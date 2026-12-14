# Despliega la API de Zombilombia en AWS Lambda (con Function URL pública) y la conecta al juego.
#
# Requisitos: AWS CLI v2, Docker Desktop encendido, un perfil de AWS con permisos para IAM y Lambda,
# y el connection string de MongoDB Atlas (se pide oculto si no se pasa; nunca se guarda en el repo).
#
#   aws sso login --profile <perfil>
#   powershell -ExecutionPolicy Bypass -File .\server\deploy.ps1 -AwsProfile <perfil> -MongoUri "mongodb+srv://usuario:<db_password>@cluster.mongodb.net/"
#   (con <db_password> tal cual: el script pide la clave aparte, sin mostrarla)
param(
    [Parameter(Mandatory = $true)][string]$AwsProfile,
    [string]$Region = "us-east-1",
    [string]$FunctionName = "zombilombia-api",
    [string]$MongoUri = $env:MONGODB_URI
)

$ErrorActionPreference = "Stop"
$aws = (Get-Command aws -ErrorAction SilentlyContinue).Source
if (-not $aws) { $aws = "C:\Program Files\Amazon\AWSCLIV2\aws.exe" }
if (-not (Test-Path -LiteralPath $aws)) { throw "No encontré AWS CLI v2." }

$here = $PSScriptRoot
$root = Split-Path $here -Parent
$build = Join-Path $root "build"
New-Item -ItemType Directory -Force $build | Out-Null

function Read-Secret($prompt) {
    $sec = Read-Host $prompt -AsSecureString
    [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
}
# El connection string solo se pide al crear la función o si se pasa -MongoUri (para cambiarlo).
# Para actualizar solo el código basta con:  deploy.ps1 -AwsProfile <perfil>
# Se puede pasar tal como lo da Atlas, con <db_password>: entonces se pide solo la clave, oculta.
function Resolve-MongoUri($uri) {
    if (-not $uri) { $uri = Read-Secret "Connection string de MongoDB Atlas (mongodb+srv://...)" }
    $uri = $uri.Trim().Trim('"', "'")
    if ($uri -match '<db_password>') {
        $clave = (Read-Secret "Clave del usuario de la base de datos").Trim()
        if (-not $clave) { throw "No escribiste la clave." }
        $uri = $uri.Replace('<db_password>', [uri]::EscapeDataString($clave))
    }
    if ($uri -notmatch '^mongodb(\+srv)?://') {
        throw "El connection string debe empezar con mongodb+srv:// o mongodb:// (llegaron $($uri.Length) caracteres)."
    }
    $uri
}

# En Windows PowerShell 5.1, lo que un programa escribe en stderr se vuelve error fatal si
# $ErrorActionPreference es "Stop"; por eso aquí se baja a "Continue" y se mira el código de salida.
function Invoke-Aws {
    $old = $ErrorActionPreference; $ErrorActionPreference = "Continue"
    try { $out = & $aws @args --profile $AwsProfile --region $Region }
    finally { $ErrorActionPreference = $old }
    if ($LASTEXITCODE -ne 0) { throw "Falló: aws $($args -join ' ')" }
    $out
}
function Test-Aws {
    $old = $ErrorActionPreference; $ErrorActionPreference = "Continue"
    try { & $aws @args --profile $AwsProfile --region $Region 2>&1 | Out-Null }
    finally { $ErrorActionPreference = $old }
    $LASTEXITCODE -eq 0
}
function Write-Json($path, $obj) { [IO.File]::WriteAllText($path, ($obj | ConvertTo-Json -Depth 6 -Compress)) }

$envFile = Join-Path $build "env.json"
try {
    # 1. Dependencias (driver de MongoDB) con Docker, sin instalar Node en Windows
    Write-Host "Instalando dependencias con Docker..."
    docker run --rm -v "${here}:/app" -w /app node:22-alpine npm install --omit=dev --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw "npm install en Docker falló (¿está encendido Docker Desktop?)" }

    # 2. Empaquetar (tar de Windows crea el zip con rutas que Lambda entiende)
    $zip = Join-Path $build "api.zip"
    if (Test-Path $zip) { Remove-Item $zip }
    Push-Location $here
    # ruta completa: si se lanza desde Git Bash, "tar.exe" sería el de Git, que no sabe crear zip
    $tar = Join-Path $env:SystemRoot "System32\tar.exe"
    try { & $tar -a -c -f $zip index.mjs package.json node_modules } finally { Pop-Location }
    if ($LASTEXITCODE -ne 0) { throw "No pude crear el zip." }

    # 3. Rol de la función (solo puede escribir sus logs)
    $roleName = "$FunctionName-role"
    if (-not (Test-Aws iam get-role --role-name $roleName)) {
        Write-Host "Creando rol $roleName..."
        $trustFile = Join-Path $build "trust.json"
        Write-Json $trustFile @{ Version = "2012-10-17"; Statement = @(@{ Effect = "Allow"; Principal = @{ Service = "lambda.amazonaws.com" }; Action = "sts:AssumeRole" }) }
        Invoke-Aws iam create-role --role-name $roleName --assume-role-policy-document "file://$trustFile" | Out-Null
        Invoke-Aws iam attach-role-policy --role-name $roleName --policy-arn "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole" | Out-Null
        Start-Sleep -Seconds 12   # IAM tarda unos segundos en propagar el rol
    }
    $roleArn = Invoke-Aws iam get-role --role-name $roleName --query Role.Arn --output text

    # 4. Función Lambda
    if (Test-Aws lambda get-function --function-name $FunctionName) {
        Write-Host "Actualizando función $FunctionName..."
        Invoke-Aws lambda update-function-code --function-name $FunctionName --zip-file "fileb://$zip" | Out-Null
        Invoke-Aws lambda wait function-updated --function-name $FunctionName
        if ($MongoUri) {   # solo si se pidió cambiar el connection string
            Write-Json $envFile @{ Variables = @{ MONGODB_URI = (Resolve-MongoUri $MongoUri); MONGODB_DB = "zombilombia" } }
            Invoke-Aws lambda update-function-configuration --function-name $FunctionName --environment "file://$envFile" | Out-Null
            Invoke-Aws lambda wait function-updated --function-name $FunctionName
        }
    } else {
        Write-Json $envFile @{ Variables = @{ MONGODB_URI = (Resolve-MongoUri $MongoUri); MONGODB_DB = "zombilombia" } }
        Write-Host "Creando función $FunctionName..."
        Invoke-Aws lambda create-function --function-name $FunctionName --runtime nodejs22.x --handler index.handler `
            --role $roleArn --zip-file "fileb://$zip" --timeout 10 --memory-size 256 --environment "file://$envFile" | Out-Null
        Invoke-Aws lambda wait function-active-v2 --function-name $FunctionName
    }

    # 5. URL pública con CORS para la página
    $corsFile = Join-Path $build "cors.json"
    Write-Json $corsFile @{
        AllowOrigins = @("https://carlosb.dev", "https://www.carlosb.dev", "https://d3v9xgt3wg7str.cloudfront.net", "http://localhost:8080")
        AllowMethods = @("GET", "POST", "PUT")
        AllowHeaders = @("content-type")
        MaxAge       = 86400
    }
    if (Test-Aws lambda get-function-url-config --function-name $FunctionName) {
        Invoke-Aws lambda update-function-url-config --function-name $FunctionName --cors "file://$corsFile" | Out-Null
    } else {
        Write-Host "Creando URL pública..."
        Invoke-Aws lambda create-function-url-config --function-name $FunctionName --auth-type NONE --cors "file://$corsFile" | Out-Null
        Invoke-Aws lambda add-permission --function-name $FunctionName --statement-id public-url `
            --action lambda:InvokeFunctionUrl --principal "*" --function-url-auth-type NONE | Out-Null
        try {
            Invoke-Aws lambda add-permission --function-name $FunctionName --statement-id public-url-invoke `
                --action lambda:InvokeFunction --principal "*" --invoked-via-function-url | Out-Null
        } catch { Write-Warning "No se agregó el permiso lambda:InvokeFunction para la URL (puede no hacer falta en esta cuenta)." }
    }
    $url = (Invoke-Aws lambda get-function-url-config --function-name $FunctionName --query FunctionUrl --output text).Trim().TrimEnd('/')

    # 6. Probar y conectar el juego
    Write-Host "Probando $url/health ..."
    $health = Invoke-RestMethod "$url/health" -TimeoutSec 20
    if (-not $health.ok) { throw "La API no respondió bien." }
    [IO.File]::WriteAllText((Join-Path $root "js\config.js"),
        "// Dirección de la API que guarda registros en MongoDB (la Lambda de server/).`n// Vacía = el juego funciona igual, solo que no manda nada.`nwindow.ZOMBILOMBIA_API = '$url';`n")
    Write-Host "Listo. API: $url  (guardada en js/config.js)"
    Write-Host "Resumen de partidas: $url/stats"
}
finally {
    if (Test-Path $envFile) { Remove-Item $envFile }   # contiene el connection string
}
