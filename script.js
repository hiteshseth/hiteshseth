// QR Code Generator - From Scratch

document.addEventListener('DOMContentLoaded', () => {
    const textInput = document.getElementById('text-input');
    const generateButton = document.getElementById('generate-button');
    const canvas = document.getElementById('qr-canvas');

    generateButton.addEventListener('click', () => {
        const text = textInput.value;
        if (text) {
            generateQrCode(text, canvas);
        }
    });
});

function generateQrCode(text, canvas) {
    // For now, we'll hardcode the version and error correction level.
    const version = 1;
    const errorCorrectionLevel = 'M';

    const dataBits = encodeData(text, version, errorCorrectionLevel);

    if (!dataBits) {
        alert("The input text is too long for the selected QR code version.");
        return;
    }

    // Convert bit string to array of codewords (bytes)
    const dataCodewords = [];
    for (let i = 0; i < dataBits.length; i += 8) {
        dataCodewords.push(parseInt(dataBits.substring(i, i + 8), 2));
    }

    const errorCorrectionCodewords = addErrorCorrection(dataCodewords, version, errorCorrectionLevel);

    const finalMessage = [...dataCodewords, ...errorCorrectionCodewords];

    // Convert final message back to a bit string
    let finalBitstream = '';
    finalMessage.forEach(code => {
        finalBitstream += code.toString(2).padStart(8, '0');
    });

    const matrix = buildMatrix(finalBitstream, version);

    const { bestMask, maskedMatrix } = findBestMask(matrix, version, errorCorrectionLevel);

    // Place the final format string into the matrix
    const formatString = getFormatString(errorCorrectionLevel, bestMask);
    placeFormatInformation(maskedMatrix, formatString);

    render(maskedMatrix, canvas);
}

function findBestMask(matrix, version, errorCorrectionLevel) {
    let bestMask = -1;
    let minPenalty = Infinity;

    for (let i = 0; i < 8; i++) {
        const tempMatrix = applyMask(matrix, i);
        const formatString = getFormatString(errorCorrectionLevel, i);
        placeFormatInformation(tempMatrix, formatString);

        const penalty = calculatePenalty(tempMatrix);
        if (penalty < minPenalty) {
            minPenalty = penalty;
            bestMask = i;
        }
    }

    const maskedMatrix = applyMask(matrix, bestMask);
    return { bestMask, maskedMatrix };
}

function applyMask(matrix, maskId) {
    const size = matrix.length;
    const newMatrix = JSON.parse(JSON.stringify(matrix)); // Deep copy

    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            // Only mask data modules (not function patterns, which are > 1 or < 0)
            if (matrix[r][c] === 0 || matrix[r][c] === 1) {
                 if (getMaskBit(maskId, r, c)) {
                    newMatrix[r][c] = newMatrix[r][c] === 1 ? 0 : 1; // Invert
                }
            }
        }
    }
    return newMatrix;
}

function getMaskBit(maskId, r, c) {
    switch (maskId) {
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
        case 6: return ((((r * c) % 2) + ((r * c) % 3)) % 2) === 0;
        case 7: return ((((r + c) % 2) + ((r * c) % 3)) % 2) === 0;
    }
}

function calculatePenalty(matrix) {
    let penalty = 0;
    const size = matrix.length;

    // Penalty 1: 5+ consecutive same-colored modules in a row/column
    for(let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            let rowCount = 1;
            let colCount = 1;
            for(let i = 1; i < 5 && c + i < size; i++) if(matrix[r][c] === matrix[r][c+i]) rowCount++; else break;
            for(let i = 1; i < 5 && r + i < size; i++) if(matrix[r][c] === matrix[r+i][c]) colCount++; else break;
            if (rowCount >= 5) penalty += 3 + (rowCount - 5);
            if (colCount >= 5) penalty += 3 + (colCount - 5);
        }
    }

    // Penalty 2: 2x2 blocks of same-colored modules
    for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
            const color = matrix[r][c];
            if (color === matrix[r+1][c] && color === matrix[r][c+1] && color === matrix[r+1][c+1]) {
                penalty += 3;
            }
        }
    }

    // Penalty 3: Patterns that look like finder patterns
    const finderPattern1 = [1,0,1,1,1,0,1,0,0,0,0];
    const finderPattern2 = [0,0,0,0,1,0,1,1,1,0,1];
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size - 10; c++) {
            let rowSlice = matrix[r].slice(c, c+11);
            if(rowSlice.every((v,i) => v === finderPattern1[i]) || rowSlice.every((v,i) => v === finderPattern2[i])) penalty += 40;

            let colSlice = [];
            for(let i=0; i<11; i++) colSlice.push(matrix[r+i]?.[c]);
            if(colSlice.every((v,i) => v === finderPattern1[i]) || colSlice.every((v,i) => v === finderPattern2[i])) penalty += 40;
        }
    }

    // Penalty 4: Imbalance of dark/light modules
    let darkModules = 0;
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            if (matrix[r][c] === 1) darkModules++;
        }
    }
    const percentDark = (darkModules / (size * size)) * 100;
    const prevMultipleOf5 = Math.floor(percentDark / 5) * 5;
    const nextMultipleOf5 = Math.ceil(percentDark / 5) * 5;
    penalty += Math.min(Math.abs(prevMultipleOf5 - 50) / 5, Math.abs(nextMultipleOf5 - 50) / 5) * 10;

    return penalty;
}

function getFormatString(ecLevel, maskId) {
    const ecLevelBits = { 'L': '01', 'M': '00', 'Q': '11', 'H': '10' }[ecLevel];
    const maskBits = maskId.toString(2).padStart(3, '0');
    const data = parseInt(ecLevelBits + maskBits, 2);

    let format = data << 10;
    const g = 0x537; // Generator polynomial for BCH(15,5)
    for (let i = 4; i >= 0; i--) {
        if ((format >> (i + 10)) & 1) {
            format ^= (g << i);
        }
    }

    const finalFormat = ((data << 10) | format) ^ 0x5412; // XOR with mask
    return finalFormat.toString(2).padStart(15, '0');
}

function placeFormatInformation(matrix, formatString) {
    const size = matrix.length;
    let bitIndex = 0;

    // Top-left area
    for (let i = 0; i < 9; i++) if (i !== 6) matrix[8][i] = parseInt(formatString[bitIndex++], 10);
    bitIndex = 0;
    for (let i = 8; i >= 0; i--) if (i !== 6) matrix[i][8] = parseInt(formatString[bitIndex++], 10);

    bitIndex = 0;
    // Bottom-right and top-right area
    for (let i = size - 1; i >= size - 8; i--) matrix[i][8] = parseInt(formatString[bitIndex++], 10);
    bitIndex = 0;
    for (let i = size - 8; i < size; i++) matrix[8][i] = parseInt(formatString[bitIndex++], 10);
}


function render(matrix, canvas) {
    const ctx = canvas.getContext('2d');
    const size = matrix.length;
    const quietZone = 4;
    canvas.width = canvas.height = (size + 2 * quietZone) * 5;
    const moduleSize = canvas.width / (size + 2 * quietZone);

    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            if (matrix[r][c] === 1) {
                ctx.fillStyle = 'black';
                ctx.fillRect((c + quietZone) * moduleSize, (r + quietZone) * moduleSize, moduleSize, moduleSize);
            }
        }
    }
}

function buildMatrix(bitStream, version) {
    const matrixSize = (version - 1) * 4 + 21;
    const matrix = Array.from({ length: matrixSize }, () => Array(matrixSize).fill(null));

    placeFinderPatterns(matrix, matrixSize);
    placeTimingPatterns(matrix, matrixSize);
    placeDarkModuleAndReserveFormat(matrix, matrixSize, version);

    placeData(matrix, matrixSize, bitStream);

    // Fill null modules with 0 (white)
    for (let r = 0; r < matrixSize; r++) {
        for (let c = 0; c < matrixSize; c++) {
            if (matrix[r][c] === null) {
                matrix[r][c] = 0;
            }
        }
    }

    return matrix;
}

function placeFinderPatterns(matrix, size) {
    const pattern = [
        [1, 1, 1, 1, 1, 1, 1],
        [1, 0, 0, 0, 0, 0, 1],
        [1, 0, 1, 1, 1, 0, 1],
        [1, 0, 1, 1, 1, 0, 1],
        [1, 0, 1, 1, 1, 0, 1],
        [1, 0, 0, 0, 0, 0, 1],
        [1, 1, 1, 1, 1, 1, 1],
    ];

    // Top-left
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) matrix[r][c] = pattern[r][c];
    // Top-right
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) matrix[r][size - 7 + c] = pattern[r][c];
    // Bottom-left
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) matrix[size - 7 + r][c] = pattern[r][c];

    // Add separators
    for (let i = 0; i < 8; i++) {
        matrix[7][i] = 0; // Top-left separator
        matrix[i][7] = 0;
        matrix[7][size - i - 1] = 0; // Top-right separator
        matrix[i][size - 8] = 0;
        matrix[size - 8][i] = 0; // Bottom-left separator
        matrix[size - i - 1][7] = 0;
    }
}

function placeTimingPatterns(matrix, size) {
    for (let i = 8; i < size - 8; i++) {
        matrix[6][i] = (i % 2 === 0) ? 1 : 0;
        matrix[i][6] = (i % 2 === 0) ? 1 : 0;
    }
}

function placeDarkModuleAndReserveFormat(matrix, size, version) {
    // Place dark module
    matrix[4 * version + 9][8] = 1;

    // Reserve format information area
    for (let i = 0; i < 9; i++) matrix[8][i] = -1;
    for (let i = 0; i < 8; i++) matrix[i][8] = -1;
    matrix[8][size - 8] = -1;
    for (let i = 0; i < 8; i++) matrix[size - 1 - i][8] = -1;
    for (let i = 0; i < 8; i++) matrix[8][size - 1 - i] = -1;
}

function placeData(matrix, size, bitStream) {
    let bitIndex = 0;
    let direction = -1; // -1 for up, 1 for down

    for (let c = size - 1; c > 0; c -= 2) {
        if (c === 6) c--; // Skip vertical timing pattern

        for (let i = 0; i < size; i++) {
            const r = (direction === -1) ? (size - 1 - i) : i;
            for (let c_offset = 0; c_offset < 2; c_offset++) {
                const col = c - c_offset;
                if (matrix[r][col] === null) {
                    if (bitIndex < bitStream.length) {
                        matrix[r][col] = parseInt(bitStream[bitIndex], 10);
                        bitIndex++;
                    } else {
                        matrix[r][col] = 0; // Pad with 0 if data runs out
                    }
                }
            }
        }
        direction *= -1; // Change direction
    }
}

function addErrorCorrection(dataCodewords, version, errorCorrectionLevel) {
    const eccInfo = ECC_TABLE[`${version}-${errorCorrectionLevel}`];
    const numEcCodewords = eccInfo[1];

    const generator = getGeneratorPolynomial(numEcCodewords);

    // For now, we only handle single-block messages (versions 1-9)
    const dataPolynomial = dataCodewords.slice();

    // Pad the data polynomial with zeros for the division
    for (let i = 0; i < numEcCodewords; i++) {
        dataPolynomial.push(0);
    }

    const remainder = polynomialDivide(dataPolynomial, generator);
    return remainder;
}

function getGeneratorPolynomial(numEcCodewords) {
    let g = [1]; // Start with g(x) = 1
    for (let i = 0; i < numEcCodewords; i++) {
        g = polynomialMultiply(g, [1, ANTILOG_TABLE[i]]);
    }
    return g;
}

function polynomialMultiply(p1, p2) {
    const result = new Array(p1.length + p2.length - 1).fill(0);
    for (let i = 0; i < p1.length; i++) {
        for (let j = 0; j < p2.length; j++) {
            if (p1[i] !== 0 && p2[j] !== 0) {
                const log_p1_i = LOG_TABLE[p1[i]];
                const log_p2_j = LOG_TABLE[p2[j]];
                const product = ANTILOG_TABLE[(log_p1_i + log_p2_j) % 255];
                result[i + j] ^= product;
            }
        }
    }
    return result;
}

function polynomialDivide(data, generator) {
    let remainder = data.slice();
    for (let i = 0; i < data.length - generator.length + 1; i++) {
        const coefficient = remainder[i];
        if (coefficient !== 0) {
            const log_coefficient = LOG_TABLE[coefficient];
            for (let j = 0; j < generator.length; j++) {
                if (generator[j] !== 0) {
                    const term = ANTILOG_TABLE[(LOG_TABLE[generator[j]] + log_coefficient) % 255];
                    remainder[i + j] ^= term;
                }
            }
        }
    }
    return remainder.slice(data.length - generator.length + 1);
}

function encodeData(text, version, errorCorrectionLevel) {
    // For now, we only support byte mode.
    const modeIndicator = '0100';

    // Character count indicator length depends on the version.
    // For version 1-9 in byte mode, it's 8 bits.
    const characterCountIndicatorLength = 8;

    const utf8Bytes = new TextEncoder().encode(text);

    // The number of data codewords for Version 1, Level M is 16.
    const totalDataCodewords = 16;
    const totalDataBits = totalDataCodewords * 8;

    // Check if the text is too long for this version/error level.
    // 4 bits for mode, 8 for length, 8*N for data.
    if (4 + characterCountIndicatorLength + (utf8Bytes.length * 8) > totalDataBits) {
        return null;
    }

    let characterCountIndicator = utf8Bytes.length.toString(2);
    while (characterCountIndicator.length < characterCountIndicatorLength) {
        characterCountIndicator = '0' + characterCountIndicator;
    }

    let bitString = '';
    for (const byte of utf8Bytes) {
        let bits = byte.toString(2);
        while (bits.length < 8) {
            bits = '0' + bits;
        }
        bitString += bits;
    }

    let dataBitstream = modeIndicator + characterCountIndicator + bitString;

    // Add terminator if there is space.
    if (dataBitstream.length < totalDataBits) {
        dataBitstream += '0000';
    }

    // Pad with '0's to make the length a multiple of 8.
    while (dataBitstream.length % 8 !== 0) {
        dataBitstream += '0';
    }

    // Add padding bytes until the stream is full.
    const paddingBytes = ['11101100', '00010001'];
    let paddingIndex = 0;
    while (dataBitstream.length < totalDataBits) {
        dataBitstream += paddingBytes[paddingIndex];
        paddingIndex = (paddingIndex + 1) % 2;
    }

    return dataBitstream.substring(0, totalDataBits);
}
