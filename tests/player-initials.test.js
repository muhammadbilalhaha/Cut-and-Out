import test from 'node:test';
import assert from 'node:assert/strict';
import {playerInitials} from '../src/features/room/utils/playerInitials.js';
test('player avatars show first and last initials to distinguish same first names',()=>{
 assert.equal(playerInitials('Muhammad Bilal'),'MB');
 assert.equal(playerInitials('Muhammad Abdullah'),'MA');
 assert.equal(playerInitials('Muhammad Ibrahim Khan'),'MK');
 assert.equal(playerInitials('  Dot  '),'D');
 assert.equal(playerInitials('محمد بلال'),'مب');
});
