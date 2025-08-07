// This file contains constants and tables needed for QR code generation.

// Galois Field Log/Antilog tables for GF(2^8)
// The primitive polynomial is x^8 + x^4 + x^3 + x^2 + 1 (binary 100011101, decimal 285)
const LOG_TABLE = new Array(256);
const ANTILOG_TABLE = new Array(255);

(function() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
        ANTILOG_TABLE[i] = x;
        LOG_TABLE[x] = i;
        x = x * 2;
        if (x > 255) {
            x = x ^ 285;
        }
    }
    // LOG_TABLE[1] is 0, which is set by the loop.
}());

// Error Correction Codewords Table
// Format: [Total Data Codewords, EC Codewords per Block, Group 1 Blocks, Group 1 Data Codewords, Group 2 Blocks, Group 2 Data Codewords]
// Data from: https://www.thonky.com/qr-code-tutorial/error-correction-table
const ECC_TABLE = {
    // Version 1
    '1-L': [19, 7, 1, 19, 0, 0],
    '1-M': [16, 10, 1, 16, 0, 0],
    '1-Q': [13, 13, 1, 13, 0, 0],
    '1-H': [9, 17, 1, 9, 0, 0],
    // Version 2
    '2-L': [34, 10, 1, 34, 0, 0],
    '2-M': [28, 16, 1, 28, 0, 0],
    '2-Q': [22, 22, 1, 22, 0, 0],
    '2-H': [16, 28, 1, 16, 0, 0],
    // Version 3
    '3-L': [55, 15, 1, 55, 0, 0],
    '3-M': [44, 26, 1, 44, 0, 0],
    '3-Q': [34, 18, 2, 17, 0, 0],
    '3-H': [26, 22, 2, 13, 0, 0],
    // Add more versions as needed
};

// Other constants will be added here later.
