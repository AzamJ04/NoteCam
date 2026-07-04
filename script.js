/**
 * NoteCam Lite - Core JavaScript Logic
 * Handles image uploading, canvas overlay rendering, and download functionality.
 */

// Application State
let originalImage = null;
let generatedObjectURL = null;

// DOM Elements
const imageUpload = document.getElementById('image-upload');
const fileInfo = document.getElementById('file-info');
const btnGenerate = document.getElementById('btn-generate');
const btnDownload = document.getElementById('btn-download');

// Preview Elements
const imgOriginalPreview = document.getElementById('img-original-preview');
const imgGeneratedPreview = document.getElementById('img-generated-preview');
const originalPlaceholder = document.getElementById('original-placeholder');
const generatedPlaceholder = document.getElementById('generated-placeholder');

// Form Input Elements
const inputLatitude = document.getElementById('latitude');
const inputLongitude = document.getElementById('longitude');
const inputElevation = document.getElementById('elevation');
const inputAccuracy = document.getElementById('accuracy');
const inputTime = document.getElementById('time');
const inputNote = document.getElementById('note');

// Hidden Canvas for High-Resolution Processing
const hiddenCanvas = document.getElementById('hidden-canvas');

// Event Listeners
imageUpload.addEventListener('change', handleImageUpload);
btnGenerate.addEventListener('click', generateNoteCamImage);
btnDownload.addEventListener('click', downloadImage);

/**
 * Handle Image Upload from device
 * Reads the uploaded file, loads it into an Image object, and updates the UI previews.
 * @param {Event} event 
 */
function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    // Display selected file name
    fileInfo.textContent = `Selected: ${file.name}`;

    // Read the file as Data URL
    const reader = new FileReader();
    reader.onload = function(e) {
        // Create an Image object to get dimensions and draw on Canvas
        originalImage = new Image();
        originalImage.onload = function() {
            // Update original preview display
            imgOriginalPreview.src = e.target.result;
            imgOriginalPreview.style.display = 'block';
            originalPlaceholder.style.display = 'none';

            // Enable the Generate button now that we have an image
            btnGenerate.removeAttribute('disabled');
        };
        originalImage.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

/**
 * Generate NoteCam Image
 * Orchestrates the canvas drawing, overlay text, and watermark rendering.
 */
function generateNoteCamImage() {
    if (!originalImage) {
        alert('Please upload an image first.');
        return;
    }

    // Set canvas dimensions to match the original image resolution
    const canvasWidth = originalImage.naturalWidth;
    const canvasHeight = originalImage.naturalHeight;
    hiddenCanvas.width = canvasWidth;
    hiddenCanvas.height = canvasHeight;

    const ctx = hiddenCanvas.getContext('2d');
    
    // 1. Draw the base image
    ctx.drawImage(originalImage, 0, 0, canvasWidth, canvasHeight);

    // 2. Define sizing variables (scaled relative to image resolution)
    // Base font size is proportional to canvas width
    const fontSize = Math.max(12, Math.round(canvasWidth * 0.015));
    // Margin is proportional to font size, maintaining "around 15px" for smaller images
    const margin = Math.max(15, Math.round(fontSize * 0.7));

    // Gather manual input values
    const data = {
        latitude: inputLatitude.value || inputLatitude.placeholder.replace('e.g. ', ''),
        longitude: inputLongitude.value || inputLongitude.placeholder.replace('e.g. ', ''),
        elevation: inputElevation.value || inputElevation.placeholder.replace('e.g. ', ''),
        accuracy: inputAccuracy.value || inputAccuracy.placeholder.replace('e.g. ', ''),
        time: inputTime.value || inputTime.placeholder.replace('e.g. ', ''),
        note: inputNote.value || inputNote.placeholder.replace('e.g. ', '')
    };

    // 3. Draw NoteCam overlay box and text
    drawOverlay(ctx, canvasWidth, canvasHeight, fontSize, margin, data);

    // 4. Draw Watermark
    drawWatermark(ctx, canvasWidth, canvasHeight, fontSize, margin);

    // 5. Convert canvas to blob and set object URL (high compatibility for mobile/desktops)
    hiddenCanvas.toBlob(function(blob) {
        if (!blob) {
            alert('Failed to generate image.');
            return;
        }

        // Revoke the old object URL to prevent memory leaks
        if (generatedObjectURL) {
            URL.revokeObjectURL(generatedObjectURL);
        }

        // Create new object URL pointing to the image data
        generatedObjectURL = URL.createObjectURL(blob);

        // Update preview image source
        imgGeneratedPreview.src = generatedObjectURL;
        imgGeneratedPreview.style.display = 'block';
        generatedPlaceholder.style.display = 'none';

        // Show the mobile tip container
        document.getElementById('download-hint').style.display = 'block';

        // 6. Enable Download button
        btnDownload.removeAttribute('disabled');
    }, 'image/png');
}

/**
 * Draw Translucent NoteCam Text Overlay
 * Draws a light grey rectangle in bottom-left corner with metadata values.
 * @param {CanvasRenderingContext2D} ctx 
 * @param {number} canvasWidth 
 * @param {number} canvasHeight 
 * @param {number} fontSize 
 * @param {number} margin 
 * @param {Object} data 
 */
function drawOverlay(ctx, canvasWidth, canvasHeight, fontSize, margin, data) {
    // Formulate lines of text exactly as requested
    const lines = [
        `Latitude: ${data.latitude}`,
        `Longitude: ${data.longitude}`,
        `Elevation: ${data.elevation}`,
        `Accuracy: ${data.accuracy}`,
        `Time: ${data.time}`,
        `Note: ${data.note}`
    ];

    // Set font style
    const fontName = 'sans-serif';
    ctx.font = `${fontSize}px ${fontName}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    // Precise padding and spacing matching the reference image crop
    const paddingLeft = fontSize * 0.25;  // Very close to the left border
    const paddingTop = fontSize * 0.22;   // Very close to the top border
    const lineHeight = fontSize * 1.12;   // Extremely compact line spacing

    // Box dimensions matching the exact proportions of the reference crop
    const boxHeight = (5 * lineHeight + fontSize) + (paddingTop * 2);
    const boxWidth = fontSize * 13.0;      // Slightly shorter scaled fixed width

    // Position of the overlay box (Bottom-Left corner, flush against the edges)
    const boxX = 0;
    const boxY = canvasHeight - boxHeight;

    // Draw background translucent rectangle (75% opacity light grey)
    ctx.fillStyle = 'rgba(225, 225, 225, 0.75)';
    ctx.fillRect(boxX, boxY, boxWidth, boxHeight);

    // Draw each line of text inside the box in black
    ctx.fillStyle = 'black';
    const textMaxWidth = boxWidth - (paddingLeft * 2);

    lines.forEach((line, index) => {
        const textX = boxX + paddingLeft;
        const textY = boxY + paddingTop + (index * lineHeight);
        // Use 4th parameter of fillText to compress text if it exceeds the fixed box width
        ctx.fillText(line, textX, textY, textMaxWidth);
    });
}

/**
 * Draw Powered by NoteCam Watermark
 * Draws the watermark text in the bottom-right corner.
 * @param {CanvasRenderingContext2D} ctx 
 * @param {number} canvasWidth 
 * @param {number} canvasHeight 
 * @param {number} fontSize 
 * @param {number} margin 
 */
function drawWatermark(ctx, canvasWidth, canvasHeight, fontSize, margin) {
    ctx.save();

    // Text Style: Orange, Bold, Italic (larger size to match NoteCam branding)
    ctx.fillStyle = '#e55c3c'; // Vibrant orange-red matching NoteCam
    ctx.font = `italic bold ${fontSize * 1.5}px sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';

    // Shadow Style: Small subtle dark shadow for readability on bright backgrounds
    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
    ctx.shadowBlur = Math.max(2, Math.round(fontSize * 0.1));
    ctx.shadowOffsetX = Math.max(1, Math.round(fontSize * 0.05));
    ctx.shadowOffsetY = Math.max(1, Math.round(fontSize * 0.05));

    // Position (Bottom-Right corner)
    const watermarkX = canvasWidth - margin;
    const watermarkY = canvasHeight - margin;

    // Draw the text
    ctx.fillText('Powered by NoteCam', watermarkX, watermarkY);

    ctx.restore();
}

/**
 * Trigger Download of the generated image
 */
function downloadImage() {
    if (!generatedObjectURL) return;

    // Create a temporary link element
    const link = document.createElement('a');
    link.download = 'notecam_image.png';
    link.href = generatedObjectURL;

    // Trigger download
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
