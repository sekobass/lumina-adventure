import test from 'node:test';
import assert from 'node:assert/strict';
import {pickerRows,pickerPage} from '../src/team-picker.js';
const candidates=[
 {id:'u1',s:{id:'m001'},name:'ルミナ',element:'light',role:'回復',rarity:6,level:4,power:400,favorite:true,assigned:true},
 {id:'u2',s:{id:'m002'},name:'ドラゴン',element:'fire',role:'物理攻撃',rarity:5,level:20,power:300,favorite:false,assigned:false},
 {id:'u3',s:{id:'m002'},name:'ドラゴン',element:'fire',role:'物理攻撃',rarity:5,level:6,power:200,favorite:true,assigned:false}
];
test('filters combine and retain distinct owned individuals',()=>{
 assert.deepEqual(pickerRows(candidates,{element:'fire',rarity:'5',role:'物理攻撃',group:'unassigned'}).map(x=>x.id),['u2','u3']);
 assert.deepEqual(pickerRows(candidates,{element:'fire',group:'favorite',query:'ｍ００２'}).map(x=>x.id),['u3']);
 assert.equal(pickerRows(candidates,{rarity:'1'}).length,0);
});
test('sorting changes order without mutating input',()=>{
 assert.deepEqual(pickerRows(candidates,{sort:'level'}).map(x=>x.id),['u2','u3','u1']);
 assert.deepEqual(candidates.map(x=>x.id),['u1','u2','u3']);
});
test('24 items per page; clamp on empty and shrinking results',()=>{
 const many=Array.from({length:50},(_,i)=>i);
 assert.deepEqual(pickerPage(many,1).items,many.slice(24,48));
 assert.deepEqual(pickerPage(many,99),{pages:3,index:2,items:[48,49]});
 assert.deepEqual(pickerPage([],5),{pages:1,index:0,items:[]});
});
