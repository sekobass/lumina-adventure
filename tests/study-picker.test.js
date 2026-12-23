import test from 'node:test';
import assert from 'node:assert/strict';
import {pickerRows,pickerPage} from '../src/team-picker.js';
const rows=[
{id:'u1',name:'木の仲間',element:'wood',role:'guard',rarity:6,level:30,power:900,favorite:true,assigned:true,active:true,teams:['t1','t2']},
{id:'u2',name:'火の仲間',element:'fire',role:'fighter',rarity:4,level:12,power:400,favorite:false,assigned:true,active:false,teams:['t2']},
{id:'u3',name:'水の仲間',element:'water',role:'support',rarity:2,level:5,power:200,favorite:true,assigned:false,active:false,teams:[]}
];
const ids=filters=>pickerRows(rows,filters).map(x=>x.id);
test('study picker: favorites and team groups combine with other filters',()=>{
 assert.deepEqual(ids({group:'favorite'}),['u1','u3']);
 assert.deepEqual(ids({group:'active'}),['u1']);
 assert.deepEqual(ids({group:'team:t2'}),['u1','u2']);
 assert.deepEqual(ids({group:'unassigned'}),['u3']);
 assert.deepEqual(ids({group:'favorite',element:'water'}),['u3']);
 assert.deepEqual(ids({group:'team:t9'}),[]);
 assert.deepEqual(ids({group:'team:t1',query:'u1'}),['u1']);
 assert.deepEqual(ids({group:'team:t2',rarity:'4'}),['u2']);
 assert.equal(pickerPage(rows,100,2).items[0].id,'u3');
 assert.equal(pickerPage([],100).index,0);
});
