/**
 * Beast Movies Admin - Local-first data client.
 * Seeds from data_json/*.json, then persists admin edits to localStorage.
 */

const MOVIES_STORAGE_KEY = 'beast_movies_catalog';
const SLIDER_STORAGE_KEY = 'beast_movies_slider';

class MovieAPI {
    constructor() {
        this.mode = 'detecting';
        this.serverCheck = null;
        this.root = this.resolveRoot();
    }

    resolveRoot() {
        const path = window.location.pathname.replace(/\\/g, '/');
        if (path.includes('/admin/pages/')) return '../../';
        if (path.includes('/admin/')) return '../';
        return './';
    }

    isExternalUrl(value) {
        return /^https?:\/\//i.test(String(value || '').trim());
    }

    isEmbeddedUrl(value) {
        return /^(data|blob):/i.test(String(value || '').trim());
    }

    isLocalPath(value) {
        const text = String(value || '').trim();
        if (!text) return false;
        if (this.isExternalUrl(text) || this.isEmbeddedUrl(text)) return true;
        if (text.startsWith('/uploads/') || text.startsWith('uploads/')) return true;
        if (/^\.{0,2}\//.test(text)) return true;
        return /^[a-z0-9_\-./% ()]+$/i.test(text) && /\.[a-z0-9]{2,5}($|\?)/i.test(text);
    }

    isValidAssetUrl(value) {
        return this.isLocalPath(value);
    }

    resolveAssetUrl(value) {
        const text = String(value || '').trim();
        if (!text) return '';
        if (this.isExternalUrl(text) || this.isEmbeddedUrl(text)) return text;
        if (text.startsWith('/')) return text;
        return `${this.root}${text.replace(/^\.?\//, '')}`;
    }

    resolveSiteUrl(value) {
        const text = String(value || '').trim();
        if (!text) return '';
        if (/^(https?:|mailto:|tel:|#)/i.test(text)) return text;
        if (text.startsWith('/')) return text;
        return `${this.root}${text.replace(/^\.?\//, '')}`;
    }

    resolveApiUrl(route) {
        const cleanRoute = String(route || '').replace(/^\/+/, '');
        return `${this.root}${cleanRoute}`;
    }

    showLoader(show) {
        const loader = document.getElementById('global-loader');
        if (!loader) return;
        loader.classList.toggle('active', Boolean(show));
    }

    async setMode() {
        return this.ensureMode();
    }

    getMode() {
        return this.mode;
    }

    async ensureMode() {
        if (this.mode === 'server' || this.mode === 'local') return this.mode;
        if (this.serverCheck) return this.serverCheck;

        this.serverCheck = fetch(this.resolveApiUrl('api/health'), {
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        })
            .then((response) => {
                this.mode = response.ok ? 'server' : 'local';
                return this.mode;
            })
            .catch(() => {
                this.mode = 'local';
                return this.mode;
            });

        return this.serverCheck;
    }

    async requestApi(route, options = {}) {
        const headers = {
            Accept: 'application/json',
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
            ...(options.headers || {})
        };

        const response = await fetch(this.resolveApiUrl(`api/${route}`), {
            cache: 'no-store',
            ...options,
            headers
        });

        let payload = null;
        try {
            payload = await response.json();
        } catch (_) {
            payload = null;
        }

        if (!response.ok) {
            throw new Error(payload?.error || `Server returned HTTP ${response.status}`);
        }

        return payload;
    }

    async serverOrLocal(serverAction, localAction) {
        const mode = await this.ensureMode();
        if (mode === 'server') {
            return serverAction();
        }
        return localAction();
    }

    sanitize(input) {
        if (typeof input !== 'string') return input;
        return input
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    sanitizeMovie(movie) {
        const clean = { ...movie };
        Object.keys(clean).forEach((key) => {
            if (typeof clean[key] === 'string') clean[key] = this.sanitize(clean[key]);
        });
        return clean;
    }

    mapDbToFrontend(movie) {
        if (!movie) return movie;
        const mapped = { ...movie };
        mapped.id = String(mapped.id);
        mapped['460p'] = mapped['460p'] || mapped.p460 || '';
        mapped['720p'] = mapped['720p'] || mapped.p720 || '';
        mapped['1080p'] = mapped['1080p'] || mapped.p1080 || '';
        return mapped;
    }

    mapFrontendToDb(movieData) {
        if (!movieData) return movieData;
        const mapped = { ...movieData };
        mapped.p460 = mapped['460p'] || mapped.p460 || '';
        mapped.p720 = mapped['720p'] || mapped.p720 || '';
        mapped.p1080 = mapped['1080p'] || mapped.p1080 || '';
        return mapped;
    }

    async fetchJson(path) {
        const response = await fetch(path);
        if (!response.ok) throw new Error(`Unable to load ${path}`);
        return response.json();
    }

    readStorage(key) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : null;
        } catch (error) {
            console.warn('Storage read failed', error);
            return null;
        }
    }

    writeStorage(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    async seedMovies() {
        const cached = this.readStorage(MOVIES_STORAGE_KEY);
        if (cached) {
            const movies = Array.isArray(cached) ? cached.map((item) => this.mapDbToFrontend(item)) : [];
            this.writeStorage(MOVIES_STORAGE_KEY, movies);
            return movies;
        }

        const data = await this.fetchJson(`${this.root}data_json/movies.json`);
        const movies = Array.isArray(data) ? data.map((item) => this.mapDbToFrontend(item)) : [];
        this.writeStorage(MOVIES_STORAGE_KEY, movies);
        return movies;
    }

    async seedSlider() {
        const cached = this.readStorage(SLIDER_STORAGE_KEY);
        if (cached) {
            const slides = Array.isArray(cached)
                ? cached.map((item, index) => this.normalizeSlide(item, index))
                : [];
            this.writeStorage(SLIDER_STORAGE_KEY, slides);
            return slides;
        }

        const data = await this.fetchJson(`${this.root}data_json/slider.json`);
        const slides = Array.isArray(data)
            ? data.map((item, index) => this.normalizeSlide(item, index))
            : [];
        this.writeStorage(SLIDER_STORAGE_KEY, slides);
        return slides;
    }

    normalizeSlide(slide, index = 0) {
        const existingId = slide.id || index + 1;
        const source = slide.url || slide.link || '';
        const match = String(source).match(/[?&](reward|id)=([^&#]+)/i);
        const rewardId = match ? decodeURIComponent(match[2]) : '';
        return {
            ...slide,
            id: existingId,
            image: slide.image || '',
            url: rewardId ? `watch.html?reward=${rewardId}` : source
        };
    }

    async getMovies() {
        this.showLoader(true);
        try {
            const movies = await this.serverOrLocal(
                async () => {
                    const data = await this.requestApi('movies');
                    const movies = Array.isArray(data) ? data.map((item) => this.mapDbToFrontend(item)) : [];
                    this.writeStorage(MOVIES_STORAGE_KEY, movies);
                    return movies;
                },
                async () => this.seedMovies()
            );
            return movies.map((movie) => this.mapDbToFrontend(movie));
        } finally {
            this.showLoader(false);
        }
    }

    async getMovie(id) {
        this.showLoader(true);
        try {
            return this.serverOrLocal(
                async () => this.mapDbToFrontend(await this.requestApi(`movies/${encodeURIComponent(id)}`)),
                async () => {
                    const movies = await this.seedMovies();
                    return movies.map((movie) => this.mapDbToFrontend(movie)).find((movie) => String(movie.id) === String(id)) || null;
                }
            );
        } finally {
            this.showLoader(false);
        }
    }

    async addMovie(movieData) {
        this.showLoader(true);
        try {
            return this.serverOrLocal(
                async () => {
                    const clean = this.mapFrontendToDb(this.sanitizeMovie(movieData));
                    const created = await this.requestApi('movies', {
                        method: 'POST',
                        body: JSON.stringify(clean)
                    });
                    localStorage.removeItem(MOVIES_STORAGE_KEY);
                    return this.mapDbToFrontend(created);
                },
                async () => {
                    const movies = await this.seedMovies();
                    const nextId = movies.reduce((max, movie) => Math.max(max, Number(movie.id) || 0), 0) + 1;
                    const clean = this.sanitizeMovie(movieData);
                    const created = this.mapFrontendToDb({ ...clean, id: String(nextId) });
                    movies.push(created);
                    this.writeStorage(MOVIES_STORAGE_KEY, movies.map((movie) => this.mapDbToFrontend(movie)));
                    return this.mapDbToFrontend(created);
                }
            );
        } finally {
            this.showLoader(false);
        }
    }

    async updateMovie(id, movieData) {
        this.showLoader(true);
        try {
            return this.serverOrLocal(
                async () => {
                    const clean = this.mapFrontendToDb(this.sanitizeMovie({ ...movieData, id: String(id) }));
                    const updated = await this.requestApi(`movies/${encodeURIComponent(id)}`, {
                        method: 'PUT',
                        body: JSON.stringify(clean)
                    });
                    localStorage.removeItem(MOVIES_STORAGE_KEY);
                    return this.mapDbToFrontend(updated);
                },
                async () => {
                    const movies = await this.seedMovies();
                    const clean = this.mapFrontendToDb(this.sanitizeMovie({ ...movieData, id: String(id) }));
                    const index = movies.findIndex((movie) => String(movie.id) === String(id));
                    if (index === -1) throw new Error('Movie not found');
                    movies[index] = { ...movies[index], ...clean };
                    this.writeStorage(MOVIES_STORAGE_KEY, movies.map((movie) => this.mapDbToFrontend(movie)));
                    return this.mapDbToFrontend(movies[index]);
                }
            );
        } finally {
            this.showLoader(false);
        }
    }

    async deleteMovie(id) {
        this.showLoader(true);
        try {
            return this.serverOrLocal(
                async () => {
                    await this.requestApi(`movies/${encodeURIComponent(id)}`, { method: 'DELETE' });
                    localStorage.removeItem(MOVIES_STORAGE_KEY);
                    return true;
                },
                async () => {
                    const movies = await this.seedMovies();
                    const next = movies.filter((movie) => String(movie.id) !== String(id));
                    this.writeStorage(MOVIES_STORAGE_KEY, next.map((movie) => this.mapDbToFrontend(movie)));
                    return true;
                }
            );
        } finally {
            this.showLoader(false);
        }
    }

    async getSlider() {
        this.showLoader(true);
        try {
            const slides = await this.serverOrLocal(
                async () => {
                    const data = await this.requestApi('slider');
                    const slides = Array.isArray(data)
                        ? data.map((slide, index) => this.normalizeSlide(slide, index))
                        : [];
                    this.writeStorage(SLIDER_STORAGE_KEY, slides);
                    return slides;
                },
                async () => this.seedSlider()
            );
            return slides.map((slide, index) => this.normalizeSlide(slide, index));
        } finally {
            this.showLoader(false);
        }
    }

    async createSlider(slideData) {
        this.showLoader(true);
        try {
            return this.serverOrLocal(
                async () => {
                    await this.requestApi('slider', {
                        method: 'POST',
                        body: JSON.stringify(slideData)
                    });
                    localStorage.removeItem(SLIDER_STORAGE_KEY);
                    return true;
                },
                async () => {
                    const slides = await this.seedSlider();
                    const nextId = slides.reduce((max, slide) => Math.max(max, Number(slide.id) || 0), 0) + 1;
                    slides.push(this.normalizeSlide({ ...slideData, id: nextId }, slides.length));
                    this.writeStorage(SLIDER_STORAGE_KEY, slides);
                    return true;
                }
            );
        } finally {
            this.showLoader(false);
        }
    }

    async updateSlider(id, slideData) {
        this.showLoader(true);
        try {
            return this.serverOrLocal(
                async () => {
                    await this.requestApi(`slider/${encodeURIComponent(id)}`, {
                        method: 'PUT',
                        body: JSON.stringify(slideData)
                    });
                    localStorage.removeItem(SLIDER_STORAGE_KEY);
                    return true;
                },
                async () => {
                    const slides = await this.seedSlider();
                    const index = slides.findIndex((slide) => String(slide.id) === String(id));
                    if (index === -1) throw new Error('Slide not found');
                    slides[index] = this.normalizeSlide({ ...slides[index], ...slideData, id }, index);
                    this.writeStorage(SLIDER_STORAGE_KEY, slides);
                    return true;
                }
            );
        } finally {
            this.showLoader(false);
        }
    }

    async deleteSlider(id) {
        this.showLoader(true);
        try {
            return this.serverOrLocal(
                async () => {
                    await this.requestApi(`slider/${encodeURIComponent(id)}`, { method: 'DELETE' });
                    localStorage.removeItem(SLIDER_STORAGE_KEY);
                    return true;
                },
                async () => {
                    const slides = await this.seedSlider();
                    const next = slides.filter((slide) => String(slide.id) !== String(id));
                    this.writeStorage(SLIDER_STORAGE_KEY, next);
                    return true;
                }
            );
        } finally {
            this.showLoader(false);
        }
    }

    resetLocalData() {
        localStorage.removeItem(MOVIES_STORAGE_KEY);
        localStorage.removeItem(SLIDER_STORAGE_KEY);
    }
}

window.api = new MovieAPI();
