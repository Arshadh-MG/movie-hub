/**
 * Beast Movies Admin - Edit Movie Controller
 * Manages URL parameter parsing, records query hydration, form validations, and REST updates.
 */

let activeMovieId = null;

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Initialise session user profiles
    initUserProfile();

    // 2. Setup Responsive Sidebar controls
    setupSidebarToggle();

    // 3. Resolve movie record parameter and load fields
    await loadMovieData();

    // 4. Bind Live Image URL Preview
    setupLivePosterPreview();

    // 5. Bind Smart Release Year Autocompleter
    setupSmartYearAutofill();

    // 6. Setup Form Submissions & validation
    setupFormSubmission();
});

function initUserProfile() {
    const userNameElement = document.getElementById('profile-name');
    const avatarLetters = document.getElementById('avatar-letters');
    const logoutBtn = document.getElementById('sidebar-logout');

    if (window.auth) {
        const username = window.auth.getUsername();
        if (userNameElement) userNameElement.textContent = username;
        if (avatarLetters) {
            avatarLetters.textContent = username.slice(0, 2).toUpperCase();
        }
    }

    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            if (confirm('Are you sure you want to sign out?')) {
                window.auth.logout();
            }
        });
    }
}

function setupSidebarToggle() {
    const toggleBtn = document.getElementById('sidebar-toggle-btn');
    const sidebar = document.getElementById('app-sidebar');

    if (toggleBtn && sidebar) {
        toggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            sidebar.classList.toggle('open');
        });

        document.addEventListener('click', (e) => {
            if (sidebar.classList.contains('open') && !sidebar.contains(e.target) && e.target !== toggleBtn) {
                sidebar.classList.remove('open');
            }
        });
    }
}

/* --- LOAD AND HYDRATE RECORDS --- */

async function loadMovieData() {
    const urlParams = new URLSearchParams(window.location.search);
    const idParam = urlParams.get('id');

    if (!idParam) {
        showToast('Record Error', 'Missing Movie ID parameter. Redirecting...', 'error');
        setTimeout(() => window.location.href = 'movies.html', 1500);
        return;
    }

    activeMovieId = parseInt(idParam, 10);

    try {
        const movie = await window.api.getMovie(activeMovieId);
        if (!movie) {
            throw new Error(`Movie with ID ${activeMovieId} does not exist.`);
        }

        // Hydrate Basic Text Fields
        const movieImage = movie.image || '';
        document.getElementById('movie-title').value = movie.title || '';
        document.getElementById('movie-image').value = movieImage;
        document.getElementById('movie-release').value = movie.release || '';
        document.getElementById('movie-year').value = movie.year || '';
        document.getElementById('movie-category').value = movie.category || '';
        document.getElementById('movie-language').value = movie.language || '';
        document.getElementById('movie-duration').value = movie.duration || '';
        document.getElementById('movie-director').value = movie.director || '';
        document.getElementById('movie-starring').value = movie.starring || '';
        document.getElementById('movie-story').value = movie.story || '';

        // Hydrate Resolution links
        const link460 = movie['460p'] && movie['460p'] !== 'https://example.com/360.mp4' ? movie['460p'] : '';
        const link720 = movie['720p'] && movie['720p'] !== 'https://example.com/720.mp4' ? movie['720p'] : '';
        const link1080 = movie['1080p'] && movie['1080p'] !== 'https://example.com/1080.mp4' ? movie['1080p'] : '';

        document.getElementById('movie-link-460p').value = link460;
        document.getElementById('movie-link-720p').value = link720;
        document.getElementById('movie-link-1080p').value = link1080;

        // Auto-switch tabs and setup layout if they were device uploads previously
        checkAndSetupExistingUpload('movie-image', 'poster', movieImage);
        checkAndSetupExistingUpload('movie-link-460p', 'link-460', link460);
        checkAndSetupExistingUpload('movie-link-720p', 'link-720', link720);
        checkAndSetupExistingUpload('movie-link-1080p', 'link-1080', link1080);

        // Trigger visual poster preview load immediately
        triggerImmediatePreview(movieImage);
    } catch (err) {
        console.error('Failed to load movie profile data: ', err);
        showToast('Query Error', 'Movie record could not be loaded.', 'error');
        setTimeout(() => window.location.href = 'movies.html', 2000);
    }
}

function triggerImmediatePreview(imageUrl) {
    setPosterPreview(imageUrl);
}

/* --- FORM LIVE INTERACTIVITY --- */

function resolveAssetPreview(url) {
    return window.api ? window.api.resolveAssetUrl(url) : url;
}

function isValidAssetValue(url) {
    return window.api ? window.api.isValidAssetUrl(url) : /^https?:\/\/.+/i.test(url);
}

function setPosterPreview(url) {
    const previewBox = document.getElementById('poster-preview-box');
    const previewImg = document.getElementById('poster-preview-img');

    if (!previewBox || !previewImg) return;

    if (url && isValidAssetValue(url)) {
        previewImg.src = resolveAssetPreview(url);
        previewBox.classList.add('active');
    } else {
        previewImg.src = '';
        previewBox.classList.remove('active');
    }
}

function setupLivePosterPreview() {
    const imageUrlInput = document.getElementById('movie-image');
    const previewImg = document.getElementById('poster-preview-img');

    const updatePreview = () => {
        setPosterPreview(imageUrlInput.value.trim());
    };

    imageUrlInput.addEventListener('input', updatePreview);
    imageUrlInput.addEventListener('change', updatePreview);

    previewImg.addEventListener('error', () => {
        previewImg.src = '';
        previewBox.classList.remove('active');
        console.warn('Live image URL failed to load.');
    });
}

function setupSmartYearAutofill() {
    const releaseInput = document.getElementById('movie-release');
    const yearInput = document.getElementById('movie-year');

    releaseInput.addEventListener('input', () => {
        const text = releaseInput.value.trim();
        const match = text.match(/\b(19\d\d|20\d\d)\b/);
        
        if (match && match[0]) {
            if (!yearInput.value || yearInput.value.toString().length < 4) {
                yearInput.value = match[0];
                const errLabel = document.getElementById('err-movie-year');
                if (errLabel) errLabel.classList.remove('active');
            }
        }
    });
}

/* --- FORM VALIDATIONS & PUT SUBMIT --- */

function validateUrl(string) {
    if (!string || !string.trim()) return false;
    if (isValidAssetValue(string)) return true;
    try {
        const url = new URL(string);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch (_) {
        return false;  
    }
}

function setupFormSubmission() {
    const form = document.getElementById('edit-movie-form');
    
    const titleEl = document.getElementById('movie-title');
    const imageEl = document.getElementById('movie-image');
    const releaseEl = document.getElementById('movie-release');
    const yearEl = document.getElementById('movie-year');
    const categoryEl = document.getElementById('movie-category');
    const languageEl = document.getElementById('movie-language');
    const durationEl = document.getElementById('movie-duration');
    const directorEl = document.getElementById('movie-director');
    const starringEl = document.getElementById('movie-starring');
    const storyEl = document.getElementById('movie-story');
    
    const link460El = document.getElementById('movie-link-460p');
    const link720El = document.getElementById('movie-link-720p');
    const link1080El = document.getElementById('movie-link-1080p');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        let isValid = true;

        const checkField = (element, errorId, condition = true) => {
            const errEl = document.getElementById(errorId);
            if (!condition || !element.value.trim()) {
                if (errEl) errEl.classList.add('active');
                isValid = false;
            } else {
                if (errEl) errEl.classList.remove('active');
            }
        };

        checkField(titleEl, 'err-movie-title');
        checkField(releaseEl, 'err-movie-release');
        checkField(languageEl, 'err-movie-language');
        checkField(durationEl, 'err-movie-duration');
        checkField(directorEl, 'err-movie-director');
        checkField(starringEl, 'err-movie-starring');
        checkField(storyEl, 'err-movie-story');
        checkField(categoryEl, 'err-movie-category', categoryEl.value !== '');

        const yearVal = parseInt(yearEl.value, 10);
        checkField(yearEl, 'err-movie-year', !isNaN(yearVal) && yearVal >= 1900 && yearVal <= 2100);
        checkField(imageEl, 'err-movie-image', validateUrl(imageEl.value));

        const checkResLink = (element, errorId) => {
            const val = element.value.trim();
            const errEl = document.getElementById(errorId);
            if (val && !validateUrl(val)) {
                if (errEl) errEl.classList.add('active');
                isValid = false;
            } else {
                if (errEl) errEl.classList.remove('active');
            }
        };

        checkResLink(link460El, 'err-movie-link-460p');
        checkResLink(link720El, 'err-movie-link-720p');
        checkResLink(link1080El, 'err-movie-link-1080p');

        if (!isValid) {
            showToast('Form Error', 'Please correct the highlighted input fields.', 'error');
            form.scrollIntoView({ behavior: 'smooth' });
            return;
        }

        const moviePayload = {
            id: activeMovieId, // Maintain ID
            title: titleEl.value.trim(),
            image: imageEl.value.trim(),
            release: releaseEl.value.trim(),
            language: languageEl.value.trim(),
            year: yearEl.value.trim(),
            category: categoryEl.value,
            duration: durationEl.value.trim(),
            director: directorEl.value.trim(),
            starring: starringEl.value.trim(),
            story: storyEl.value.trim(),
            "460p": link460El.value.trim() || "https://example.com/360.mp4",
            "720p": link720El.value.trim() || "https://example.com/720.mp4",
            "1080p": link1080El.value.trim() || "https://example.com/1080.mp4"
        };

        try {
            const result = await window.api.updateMovie(activeMovieId, moviePayload);
            if (result) {
                showToast('Changes Saved', `"${moviePayload.title}" record updated.`, 'success');
                setTimeout(() => {
                    window.location.href = 'movies.html';
                }, 1500);
            } else {
                throw new Error('Server rejected updates payload.');
            }
        } catch (err) {
            console.error('Failed to update movie record: ', err);
            showToast('API Error', 'Failed to update records.', 'error');
        }
    });

    const bindClearError = (inputEl, errorId) => {
        inputEl.addEventListener('input', () => {
            const errEl = document.getElementById(errorId);
            if (inputEl.value.trim() && errEl) errEl.classList.remove('active');
        });
    };

    bindClearError(titleEl, 'err-movie-title');
    bindClearError(releaseEl, 'err-movie-release');
    bindClearError(languageEl, 'err-movie-language');
    bindClearError(durationEl, 'err-movie-duration');
    bindClearError(directorEl, 'err-movie-director');
    bindClearError(starringEl, 'err-movie-starring');
    bindClearError(storyEl, 'err-movie-story');
    categoryEl.addEventListener('change', () => {
        const errEl = document.getElementById('err-movie-category');
        if (categoryEl.value !== '' && errEl) errEl.classList.remove('active');
    });
}

// Toast Alerts system (identical style)
function showToast(title, desc, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconPath = '';
    if (type === 'success') {
        iconPath = '<path d="M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z"/>';
    } else if (type === 'error') {
        iconPath = '<path d="M11,15H13V17H11V15M11,7H13V13H11V7M12,2C6.47,2 2,6.47 2,12C2,17.53 6.47,22 12,22C17.53,22 22,17.53 22,12C22,6.47 17.53,2 12,2Z"/>';
    } else {
        iconPath = '<path d="M11,9H13V11H11V9M11,13H13V17H11V13M12,2C6.47,2 2,6.47 2,12C2,17.53 6.47,22 12,22C17.53,22 22,17.53 22,12C22,6.47 17.53,2 12,2Z"/>';
    }

    toast.innerHTML = `
        <div class="toast-icon">
            <svg viewBox="0 0 24 24">${iconPath}</svg>
        </div>
        <div class="toast-content">
            <div class="toast-title">${title}</div>
            <div class="toast-desc">${desc}</div>
        </div>
    `;

    container.appendChild(toast);
    setTimeout(() => toast.classList.add('show'), 50);

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400);
    }, 3500);
}

/* --- TAB ROUTING & ASYNC FILE UPLOAD HELPERS --- */

function switchFieldTab(button, fieldPrefix) {
    const tabsContainer = button.closest('.tabs-container');
    const tabName = button.getAttribute('data-tab');
    
    // Toggle active tab buttons
    tabsContainer.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    button.classList.add('active');
    
    // Toggle tab panels
    tabsContainer.querySelectorAll('[data-tab-content]').forEach(content => {
        if (content.getAttribute('data-tab-content') === tabName) {
            content.classList.remove('hidden');
        } else {
            content.classList.add('hidden');
        }
    });
}

async function handleFileSelected(fileInput, targetInputId, fieldPrefix) {
    const file = fileInput.files[0];
    if (!file) return;
    
    const wrapper = fileInput.closest('.file-upload-wrapper');
    const progressContainer = document.getElementById(`${fieldPrefix}-progress-container`);
    const progressBar = document.getElementById(`${fieldPrefix}-progress`);
    const fileInfo = document.getElementById(`${fieldPrefix}-file-info`);
    const fileNameSpan = document.getElementById(`${fieldPrefix}-file-name`);
    
    // Show progress bar
    if (progressContainer) progressContainer.classList.remove('hidden');
    if (progressBar) {
        progressBar.style.width = '0%';
        progressBar.innerText = '0%';
    }
    if (fileInfo) fileInfo.classList.add('hidden');
    
    // Disable submission buttons
    const submitBtn = document.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    
    try {
        let relativeUrl;
        try {
            relativeUrl = await uploadFileStream(file, (percent) => {
                if (progressBar) {
                    progressBar.style.width = `${percent}%`;
                    progressBar.innerText = `${percent}%`;
                }
            });
        } catch (uploadError) {
            if (!file.type.startsWith('image/')) throw uploadError;
            relativeUrl = await fileToDataUrl(file);
            if (progressBar) {
                progressBar.style.width = '100%';
                progressBar.innerText = '100%';
            }
            showToast('Local Image Ready', 'Server upload was unavailable, so the poster was embedded for local use.', 'info');
        }
        
        // Populate target hidden/underlying text input
        const targetInput = document.getElementById(targetInputId);
        if (targetInput) {
            targetInput.value = relativeUrl;
            targetInput.dispatchEvent(new Event('input', { bubbles: true }));
            targetInput.dispatchEvent(new Event('change', { bubbles: true }));

            if (targetInputId === 'movie-image') {
                setPosterPreview(relativeUrl);
            }
        }
        
        // Show file details card
        if (fileInfo && fileNameSpan) {
            fileNameSpan.innerText = `${file.name} (${formatBytes(file.size)})`;
            fileInfo.classList.remove('hidden');
        }
        if (progressContainer) progressContainer.classList.add('hidden');
        
        showToast('Upload Successful', `File "${file.name}" ready to save.`, 'success');
    } catch (err) {
        console.error('File streaming failed:', err);
        showToast('Upload Error', `Failed uploading "${file.name}": ${err.message}`, 'error');
        if (progressContainer) progressContainer.classList.add('hidden');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

function uploadFileStream(file, onProgress) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        
        xhr.upload.addEventListener('progress', (e) => {
            if (e.lengthComputable) {
                const percentage = Math.round((e.loaded * 100) / e.total);
                onProgress(percentage);
            }
        });
        
        xhr.addEventListener('load', () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    const response = JSON.parse(xhr.responseText);
                    resolve(response.url);
                } catch (err) {
                    reject(new Error("Invalid server JSON response."));
                }
            } else {
                reject(new Error(`Server returned HTTP ${xhr.status}`));
            }
        });
        
        xhr.addEventListener('error', () => {
            reject(new Error("Network connection error."));
        });
        
        const endpoint = window.api ? window.api.resolveApiUrl('api/upload') : '/api/upload';
        xhr.open('POST', endpoint, true);
        xhr.setRequestHeader('x-file-name', file.name);
        xhr.send(file);
    });
}

function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.addEventListener('load', () => resolve(reader.result));
        reader.addEventListener('error', () => reject(new Error('Could not read local image file.')));
        reader.readAsDataURL(file);
    });
}

function formatBytes(bytes, decimals = 2) {
    if (!bytes || bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

function clearUploadedFile(targetInputId, fieldPrefix) {
    const targetInput = document.getElementById(targetInputId);
    if (targetInput) targetInput.value = '';
    
    const fileInput = document.getElementById(`${targetInputId}-file`);
    if (fileInput) fileInput.value = '';
    
    const fileInfo = document.getElementById(`${fieldPrefix}-file-info`);
    if (fileInfo) fileInfo.classList.add('hidden');
    
    // Clear poster preview if applicable
    if (targetInputId === 'movie-image') {
        const previewImg = document.getElementById('poster-preview-img');
        const previewBox = document.getElementById('poster-preview-box');
        if (previewImg && previewBox) {
            previewImg.src = '';
            previewBox.classList.remove('active');
        }
    }
    
    showToast('File Removed', 'Uploaded file selection cleared.', 'info');
}

function checkAndSetupExistingUpload(targetInputId, fieldPrefix, urlValue) {
    if (urlValue && (urlValue.startsWith('/uploads/') || urlValue.startsWith('uploads/'))) {
        const inputEl = document.getElementById(targetInputId);
        if (!inputEl) return;
        
        const wrapper = inputEl.closest('.tabs-container');
        if (!wrapper) return;
        
        // Switch tab to upload mode
        const uploadTabBtn = wrapper.querySelector(`.tab-buttons button[data-tab="upload"]`);
        if (uploadTabBtn) {
            switchFieldTab(uploadTabBtn, fieldPrefix);
        }
        
        // Show file info
        const fileInfo = wrapper.querySelector('.upload-file-info');
        const fileNameSpan = wrapper.querySelector('.upload-file-name');
        
        if (fileInfo && fileNameSpan) {
            const fileName = urlValue.split('/').pop();
            // Remove timestamp prefix from view (e.g. 17178822394_file.mp4 -> file.mp4)
            const cleanName = fileName.replace(/^\d+_/, '');
            fileNameSpan.innerText = cleanName;
            fileInfo.classList.remove('hidden');
        }
    }
}
