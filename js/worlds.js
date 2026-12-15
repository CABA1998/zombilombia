// Mundos y jefes. Cada jefe nuevo que invente mi hijo se agrega aquí y en js/bosses/.
//   boss: id del archivo en js/bosses/ (null = todavía no lo ha inventado)
//   reward: monedas la primera vez que lo vences (después da 2)
'use strict';
Z.worlds = [
  {
    id: 1,
    name: 'Mundo 1: El Vecindario',
    gardens: [
      { name: 'Jardín de los Guisantes', boss: 'lanzaguisantes', reward: 6 },
      { name: 'Jardín del Sol', boss: 'girasol', reward: 7 },
      { name: 'Jardín de las Lágrimas', boss: 'cebolla', reward: 8 },
      { name: 'Jardín del Viento', boss: 'bumerania', reward: 9 },
      { name: 'Jardín Kabum', boss: 'cerezas', reward: 10 },
    ],
  },
];

Z.bosses = {}; // los archivos de js/bosses/ se registran aquí

Z.gardenKey = (w, i) => `w${w}g${i + 1}`;
Z.isBeaten = (w, i) => !!Z.save.beaten[Z.gardenKey(w, i)];
Z.isUnlocked = (w, i) => i === 0 || Z.isBeaten(w, i - 1);
Z.worldDone = w => Z.worlds.find(x => x.id === w).gardens.every((_, i) => Z.isBeaten(w, i));
