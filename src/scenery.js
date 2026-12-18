import roster from '../lumina_assets/backgrounds/v022/roster.json' with {type:'json'};

// Each group of five ends with the region's landmark. Encounter IDs
// (scout, elite, boss) share the floor's scenery even after a save reload.
const route=[
   1, 3,10, 1,19,    3, 9,10, 8, 5, // meadow
   2, 4, 7, 2, 6,    4, 8, 7, 6, 5, // forest
   9,11,13,19,12,   11, 9,13,20,14, // stream
  12, 7,20,27,24,    7,20,16,27,24, // cave
  25,19,26,25,27,   26,25,28,27,29, // ruins
  15,17,15,14,16,   17,15,16,17,18, // snow
  21,22,21,25,23,   22,21,27,22,24,   21,22,28,27,23, // volcano
  26,25,27,26,28,   27,28,25,26,18,   28,24,18,26,29, // tower
  18,28,29,24,30,   29,18,24,29,30
];
const images=new Map(roster.map(bg=>[bg.id,bg.image]));
export function stageImage(stage){
  return images.get('bg'+String(route[stage.number-1]).padStart(2,'0'));
}
