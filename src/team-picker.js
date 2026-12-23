// Team member picker filtering and pagination, independent of the DOM.
export function pickerRows(candidates, filters={}){
  const query=String(filters.query??'').normalize('NFKC').toLowerCase().trim();
  const rows=candidates.filter(x=>{
    if(filters.element&&filters.element!=='all'&&x.element!==filters.element)return false;
    if(filters.role&&filters.role!=='all'&&x.role!==filters.role)return false;
    if(filters.rarity&&filters.rarity!=='all'&&x.rarity!==Number(filters.rarity))return false;
    if(filters.group==='favorite'&&!x.favorite)return false;
    if(filters.group==='unassigned'&&x.assigned)return false;
    if(filters.group==='active'&&!x.active)return false;
    if(filters.group?.startsWith('team:')&&!x.teams?.includes(filters.group.slice(5)))return false;
    return !query||[x.name,x.id,x.s?.id].some(v=>String(v??'').normalize('NFKC').toLowerCase().includes(query));
  });
  const tie=(a,b)=>a.name.localeCompare(b.name,'ja')||a.id.localeCompare(b.id);
  const order=filters.sort??'power';
  return rows.sort((a,b)=>order==='name'?tie(a,b):order==='level'?b.level-a.level||b.power-a.power||tie(a,b):order==='rarity'?b.rarity-a.rarity||b.power-a.power||tie(a,b):b.power-a.power||b.level-a.level||tie(a,b));
}
export function pickerPage(rows,index=0,size=24){
  const pages=Math.max(1,Math.ceil(rows.length/size));
  index=Math.max(0,Math.min(pages-1,index));
  return {pages,index,items:rows.slice(index*size,(index+1)*size)};
}
