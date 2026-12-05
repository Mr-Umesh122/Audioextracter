
const videoInput = document.getElementById("videoInput");
const dropZone = document.getElementById("dropZone");
const browseBtn = document.getElementById("browseBtn");
const fileInfo = document.getElementById("fileInfo");
const fileName = document.getElementById("fileName");
const fileSize = document.getElementById("fileSize");
const removeBtn = document.getElementById("removeBtn");
const extractBtn = document.getElementById("extractBtn");
const buttonText = document.getElementById("buttonText");

const progressArea = document.getElementById("progressArea");
const errorMessage = document.getElementById("errorMessage");
const successArea = document.getElementById("successArea");
const successDetails = document.getElementById("successDetails");
const downloadBtn = document.getElementById("downloadBtn");

const previewBox = document.getElementById("previewBox");
const videoPreview = document.getElementById("videoPreview");

let selectedFile = null;
let selectedFormat = "mp3";
let previewURL = null;
let downloadURL = null;
let isProcessing = false;

const allowedExtensions = [
    "mp4", "mov", "mkv", "avi", "webm",
    "m4v", "mpeg", "mpg", "wmv", "3gp"
];

function formatSize(bytes) {
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

function clearResult() {
    errorMessage.classList.add("hidden");
    successArea.classList.add("hidden");

    if (downloadURL) {
        URL.revokeObjectURL(downloadURL);
        downloadURL = null;
    }

    downloadBtn.removeAttribute("href");
}

function setFile(file) {
    if (isProcessing) return;

    clearResult();

    if (!file) return;

    const extension = file.name.split(".").pop().toLowerCase();

    if (!allowedExtensions.includes(extension)) {
        errorMessage.textContent = "Unsupported video format.";
        errorMessage.classList.remove("hidden");
        return;
    }

    if (file.size === 0 || file.size > 1024 * 1024 * 1024) {
        errorMessage.textContent =
            "File must be larger than 0 bytes and no more than 1 GB.";
        errorMessage.classList.remove("hidden");
        return;
    }

    selectedFile = file;

    fileName.textContent = file.name;
    fileSize.textContent = formatSize(file.size);

    fileInfo.classList.remove("hidden");
    dropZone.classList.add("hidden");
    extractBtn.disabled = false;

    if (previewURL) URL.revokeObjectURL(previewURL);

    previewURL = URL.createObjectURL(file);
    videoPreview.src = previewURL;
    previewBox.classList.remove("hidden");
}

browseBtn.addEventListener("click", () => {
    videoInput.click();
});

dropZone.addEventListener("click", () => {
    videoInput.click();
});

videoInput.addEventListener("change", (event) => {
    setFile(event.target.files[0]);
});

dropZone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropZone.classList.add("dragging");
});

dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("dragging");
});

dropZone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropZone.classList.remove("dragging");

    setFile(event.dataTransfer.files[0]);
});

removeBtn.addEventListener("click", resetFile);

function resetFile() {
    if (isProcessing) return;

    selectedFile = null;
    videoInput.value = "";

    if (previewURL) {
        URL.revokeObjectURL(previewURL);
        previewURL = null;
    }

    videoPreview.removeAttribute("src");
    videoPreview.load();

    previewBox.classList.add("hidden");
    fileInfo.classList.add("hidden");
    dropZone.classList.remove("hidden");
    extractBtn.disabled = true;

    clearResult();
}

document.querySelectorAll(".format-option").forEach(button => {
    button.addEventListener("click", () => {
        if (isProcessing) return;

        document.querySelectorAll(".format-option")
            .forEach(item => item.classList.remove("active"));

        button.classList.add("active");
        selectedFormat = button.dataset.format;
        clearResult();
    });
});

extractBtn.addEventListener("click", async () => {
    if (!selectedFile || isProcessing) return;

    isProcessing = true;
    clearResult();

    extractBtn.disabled = true;
    buttonText.textContent = "Extracting...";

    progressArea.classList.remove("hidden");
    errorMessage.classList.add("hidden");

    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("output_format", selectedFormat);

    try {
        const response = await fetch("/api/extract", {
            method: "POST",
            body: formData
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(
                error.detail || "Something went wrong."
            );
        }

        const blob = await response.blob();

        if (!blob.size) {
            throw new Error("The extracted audio file is empty.");
        }

        downloadURL = URL.createObjectURL(blob);

        const originalName = selectedFile.name.replace(/\.[^/.]+$/, "");
        const outputName = originalName + "." + selectedFormat;

        downloadBtn.href = downloadURL;
        downloadBtn.download = outputName;

        successDetails.textContent =
            outputName + " • " + formatSize(blob.size);

        successArea.classList.remove("hidden");

        // Automatically start download
        downloadBtn.click();

    } catch (error) {
        errorMessage.textContent = error.message;
        errorMessage.classList.remove("hidden");

    } finally {
        isProcessing = false;
        progressArea.classList.add("hidden");
        extractBtn.disabled = !selectedFile;
        buttonText.textContent = "Extract Audio";
    }
});
