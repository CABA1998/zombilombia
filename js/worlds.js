// Mundos y jefes. Cada jefe nuevo que invente mi hijo se agrega aquí y en js/bosses/.
//   boss: id del archivo en js/bosses/ (null = todavía no lo ha inventado)
//   reward: monedas la primera vez que lo vences (después da 2)
//   hp: multiplica la vida del jefe · pace: velocidad de sus ataques (1 = normal)
//     Van subiendo jardín por jardín: para los últimos el zombi ya compró poderes de ataque
//     (cerebros rápidos, dobles y gigantes hacen casi 3 veces más daño).
'use strict';
Z.worlds = [
  {
    id: 1,
    name: 'Mundo 1: El Vecindario',
    gardens: [
      { name: 'Jardín de los Guisantes', boss: 'lanzaguisantes', reward: 6, hp: 0.8, pace: 0.85 },
      { name: 'Jardín del Sol', boss: 'girasol', reward: 7, hp: 0.85, pace: 0.85 },
      { name: 'Jardín de las Lágrimas', boss: 'cebolla', reward: 8, hp: 0.9, pace: 0.85 },
      { name: 'Jardín del Viento', boss: 'bumerania', reward: 9, hp: 2.0, pace: 0.95 },
      { name: 'Jardín Kabum', boss: 'cerezas', reward: 10, hp: 2.6, pace: 1.0 },
    ],
  },
];

Z.bosses = {}; // los archivos de js/bosses/ se registran aquí

Z.gardenKey = (w, i) => `w${w}g${i + 1}`;
Z.isBeaten = (w, i) => !!Z.save.beaten[Z.gardenKey(w, i)];
Z.isUnlocked = (w, i) => i === 0 || Z.isBeaten(w, i - 1);
Z.worldDone = w => Z.worlds.find(x => x.id === w).gardens.every((_, i) => Z.isBeaten(w, i));
