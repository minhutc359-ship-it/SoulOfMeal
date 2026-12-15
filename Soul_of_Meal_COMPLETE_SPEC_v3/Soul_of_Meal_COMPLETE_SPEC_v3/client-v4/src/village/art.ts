import './icons.css';

// Static ID to sheet coordinates. IDs from older save formats resolve to the pack.
const atlases = [
  {sheet:'goods', cols:5,rows:5, ids:[
    'scallion','ginger','shiitake','lotus','red_rice',
    'river_carp','river_loach','rock_perch','river_prawn','moon_koi',
    'herb_broth','ginger_rice','mushroom_soup','lotus_porridge','river_grill',
    'spice_blade','jade_apron','lotus_charm','forest_herb','essence',
    'sprout','water','bobber','bag','gold'
  ]},
  {sheet:'craft', cols:4,rows:3, ids:[
    'weapon','armor','helmet','boots','ring1','ring2','amulet','relic','earth','seed','green','box'
  ]},
  {sheet:'spices',cols:4,rows:2,ids:['carp_soup','loach_rice','prawn_grill','moon_broth','Muối','Gừng','Hành','Mè']}
];
const icons=new Map<string,string>();
for(const {sheet,cols,rows,ids} of atlases) ids.forEach((key,i)=>{
  icons.set(key,`<i aria-hidden="true" class="meal-icon ${sheet}" style="background-position:${100*(i%cols)/(cols-1)}% ${100*Math.floor(i/cols)/(rows-1)}%"></i>`);
});
export const icon=(id:string)=>icons.get(id.replace(/_q[12]$/,''))??icons.get('bag')!;
export function stamp(el:HTMLElement,id:string) {
  el.insertAdjacentHTML('afterbegin',icon(id));
  return el.firstElementChild as HTMLElement;
}
