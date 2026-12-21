// Generates invite codes like "K7QM-2XPA": easy to read aloud or type.
// Leaves out look-alike characters (0/O, 1/I/L) and uses crypto.randomInt, which is
// unpredictable, unlike Math.random().
const { randomInt } = require('crypto');

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function generateInviteCode() {
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += ALPHABET[randomInt(ALPHABET.length)];
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

module.exports = { generateInviteCode };
