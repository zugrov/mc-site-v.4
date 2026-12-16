const { v4: uuidv4 } = require('uuid');

function generateLeadId() {
  return uuidv4();
}

// Хоноупот-заявка получает обычный UUID: префикс «fake-» выдавал ботам ловушку.
function generateHoneypotLeadId() {
  return uuidv4();
}

module.exports = {
  generateLeadId,
  generateHoneypotLeadId,
};
