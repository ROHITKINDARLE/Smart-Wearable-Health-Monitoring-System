const CryptoJS = require('crypto-js');

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'default_encryption_key_32_chars!';

/**
 * Encrypt a JavaScript object using AES
 * @param {Object} data - Data object to encrypt
 * @returns {string} AES ciphertext string
 */
const encryptData = (data) => {
  const jsonString = JSON.stringify(data);
  const ciphertext = CryptoJS.AES.encrypt(jsonString, ENCRYPTION_KEY).toString();
  return ciphertext;
};

/**
 * Decrypt AES ciphertext back to a JavaScript object
 * @param {string} ciphertext - AES encrypted string
 * @returns {Object} Decrypted data object
 */
const decryptData = (ciphertext) => {
  const bytes = CryptoJS.AES.decrypt(ciphertext, ENCRYPTION_KEY);
  const decryptedString = bytes.toString(CryptoJS.enc.Utf8);
  return JSON.parse(decryptedString);
};

module.exports = { encryptData, decryptData };
