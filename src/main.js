(function () {
    "use strict";

    const MOVIES_KEY = "beast_movies_catalog";
    const SLIDER_KEY = "beast_movies_slider";
    const CACHE_VERSION_KEY = "beast_movies_cache_version";
    const CACHE_VERSION = "server-api-v2";
    const ROOT = document.body.dataset.root || "./";
    const SITE_DESCRIPTION = "Beast Movies is a Tamil movies streaming platform for Tamil Nadu people, with fast browsing, local posters, and Tamil cinema collections.";
    const PLACEHOLDER = "data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22400%22 height=%22600%22 viewBox=%220 0 400 600%22%3E%3Crect width=%22400%22 height=%22600%22 fill=%22%23151111%22/%3E%3Cpath d=%22M70 450h260v36H70zM70 100h260v300H70z%22 fill=%22%232b2020%22/%3E%3Ccircle cx=%22200%22 cy=%22250%22 r=%2266%22 fill=%22%23f33443%22 opacity=%22.38%22/%3E%3Cpath d=%22M184 214l68 36-68 36z%22 fill=%22%23f8f3ee%22/%3E%3C/svg%3E";

    const $ = (selector, parent = document) => parent.querySelector(selector);
    const $$ = (selector, parent = document) => Array.from(parent.querySelectorAll(selector));

    function escapeHtml(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function asArray(value) {
        return Array.isArray(value) ? value : [];
    }

    function isAbsoluteAsset(src) {
        return /^(https?:|data:|blob:)/i.test(String(src || "").trim());
    }

    function resolveAssetPath(src) {
        const value = String(src || "").trim();
        if (!value) return PLACEHOLDER;
        if (isAbsoluteAsset(value)) return value;
        if (value.startsWith("/")) return value;
        return `${ROOT}${value.replace(/^\.?\//, "")}`;
    }

    function setMeta(selector, content) {
        if (!content) return;
        const node = document.head.querySelector(selector);
        if (node) node.setAttribute("content", content);
    }

    function setPageDescription(content) {
        setMeta('meta[name="description"]', content);
        setMeta('meta[property="og:description"]', content);
        setMeta('meta[name="twitter:description"]', content);
    }

    function readStorage(key) {
        try {
            if (localStorage.getItem(CACHE_VERSION_KEY) !== CACHE_VERSION) {
                localStorage.removeItem(MOVIES_KEY);
                localStorage.removeItem(SLIDER_KEY);
                localStorage.setItem(CACHE_VERSION_KEY, CACHE_VERSION);
            }
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : null;
        } catch (error) {
            console.warn("Storage read failed", error);
            return null;
        }
    }

    function writeStorage(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function normalizeMovie(movie) {
        return {
            ...movie,
            id: String(movie.id),
            title: movie.title || "Untitled Movie",
            image: movie.image || PLACEHOLDER,
            category: movie.category || "Tamil",
            language: movie.language || movie.category || "Tamil",
            year: String(movie.year || ""),
            release: movie.release || "Coming soon",
            duration: movie.duration || "N/A",
            director: movie.director || "N/A",
            starring: movie.starring || "N/A",
            story: movie.story || "No synopsis available.",
            "460p": movie["460p"] || movie.p460 || "",
            "720p": movie["720p"] || movie.p720 || "",
            "1080p": movie["1080p"] || movie.p1080 || ""
        };
    }

    function extractRewardId(url) {
        const text = String(url || "");
        const match = text.match(/[?&](reward|id)=([^&#]+)/i);
        return match ? decodeURIComponent(match[2]) : "";
    }

    function normalizeSlide(slide, index) {
        const rewardId = extractRewardId(slide.url || slide.link || "");
        return {
            id: slide.id || index + 1,
            image: slide.image || PLACEHOLDER,
            url: rewardId ? `watch.html?reward=${rewardId}` : (slide.url || slide.link || "search.html"),
            rewardId
        };
    }

    async function fetchJson(path) {
        const response = await fetch(path);
        if (!response.ok) {
            throw new Error(`Unable to load ${path}`);
        }
        return response.json();
    }

    async function fetchOptionalJson(path) {
        try {
            return await fetchJson(path);
        } catch (_) {
            return null;
        }
    }

    async function getMovies() {
        const serverData = await fetchOptionalJson(`${ROOT}api/movies`);
        if (serverData) {
            const movies = asArray(serverData).map(normalizeMovie);
            writeStorage(MOVIES_KEY, movies);
            return movies;
        }

        const cached = readStorage(MOVIES_KEY);
        if (cached) {
            return asArray(cached).map(normalizeMovie);
        }

        const data = await fetchJson(`${ROOT}data_json/movies.json`);
        const movies = asArray(data).map(normalizeMovie);
        writeStorage(MOVIES_KEY, movies);
        return movies;
    }

    async function getSlider() {
        const serverData = await fetchOptionalJson(`${ROOT}api/slider`);
        if (serverData) {
            const slides = asArray(serverData).map(normalizeSlide);
            writeStorage(SLIDER_KEY, slides);
            return slides;
        }

        const cached = readStorage(SLIDER_KEY);
        if (cached) {
            return asArray(cached).map(normalizeSlide);
        }

        const data = await fetchJson(`${ROOT}data_json/slider.json`);
        const slides = asArray(data).map(normalizeSlide);
        writeStorage(SLIDER_KEY, slides);
        return slides;
    }

    function imageTag(src, alt, className = "") {
        return `<img class="${className}" src="${escapeHtml(resolveAssetPath(src))}" alt="${escapeHtml(alt)}" onerror="this.onerror=null;this.src='${PLACEHOLDER}'">`;
    }

    function movieUrl(movie) {
        return `watch.html?reward=${encodeURIComponent(movie.id)}`;
    }

    function storyPreview(movie, length = 150) {
        return String(movie.story || "").replace(/^Synopsis:\s*/i, "").slice(0, length).trim();
    }

    function renderMovieCard(movie) {
        return `
            <a class="movie-card" href="${movieUrl(movie)}" aria-label="Watch ${escapeHtml(movie.title)}">
                <div class="poster-frame">${imageTag(movie.image, movie.title)}</div>
                <div class="movie-card-body">
                    <h3>${escapeHtml(movie.title)}</h3>
                    <div class="movie-meta">
                        <span class="badge">${escapeHtml(movie.year)}</span>
                        <span class="badge">${escapeHtml(movie.category)}</span>
                    </div>
                </div>
            </a>
        `;
    }

    function renderListCard(movie) {
        return `
            <a class="list-card" href="${movieUrl(movie)}">
                <div class="list-poster">${imageTag(movie.image, movie.title)}</div>
                <div class="list-info">
                    <h3>${escapeHtml(movie.title)}</h3>
                    <div class="movie-meta">
                        <span class="badge hot">${escapeHtml(movie.year)}</span>
                        <span class="badge">${escapeHtml(movie.language)}</span>
                        <span class="badge">${escapeHtml(movie.category)}</span>
                    </div>
                    <p>${escapeHtml(storyPreview(movie, 190))}</p>
                </div>
                <div class="list-action">
                    <span class="ghost-cta">Watch Now</span>
                </div>
            </a>
        `;
    }

    function renderEmpty(target, message) {
        if (target) {
            target.innerHTML = `<div class="empty-state">${escapeHtml(message)}</div>`;
        }
    }

    function getVideoSources(movie) {
        return [
            { key: "460p", label: "460p SD", url: movie["460p"] },
            { key: "720p", label: "720p HD", url: movie["720p"] },
            { key: "1080p", label: "1080p Full HD", url: movie["1080p"] }
        ].filter((source) => source.url && source.url !== "#");
    }

    function setActiveNav() {
        const file = location.pathname.split("/").pop() || "index.html";
        $$("[data-nav-link]").forEach((link) => {
            const href = link.getAttribute("href");
            if (href && href.endsWith(file)) {
                link.classList.add("active");
            }
        });
    }

    function bindNav() {
        const drawer = $("[data-mobile-drawer]");
        const openButton = $("[data-nav-open]");
        const closeButton = $("[data-nav-close]");

        if (!drawer || !openButton || !closeButton) return;

        const close = () => {
            drawer.classList.remove("active");
            document.body.classList.remove("nav-open");
        };

        openButton.addEventListener("click", () => {
            drawer.classList.add("active");
            document.body.classList.add("nav-open");
        });

        closeButton.addEventListener("click", close);
        drawer.addEventListener("click", (event) => {
            if (event.target === drawer) close();
        });
    }

    function renderSection(containerId, movies, category, year, limit = 10) {
        const target = document.getElementById(containerId);
        if (!target) return;

        const filtered = movies
            .filter((movie) => (!category || movie.category === category) && (!year || movie.year === String(year)))
            .slice(0, limit);

        if (!filtered.length) {
            renderEmpty(target, "No movies found in this collection yet.");
            return;
        }

        target.innerHTML = filtered.map(renderMovieCard).join("");
    }

    function renderStats(movies) {
        const total = movies.length;
        const years = new Set(movies.map((movie) => movie.year).filter(Boolean)).size;
        const tamil = movies.filter((movie) => movie.category === "Tamil").length;
        const hollywood = movies.filter((movie) => movie.category === "Hollywood").length;

        const values = {
            totalMovies: total,
            totalYears: years,
            tamilCount: tamil,
            hollywoodCount: hollywood
        };

        Object.entries(values).forEach(([id, value]) => {
            const node = document.getElementById(id);
            if (node) node.textContent = value;
        });
    }

    function buildSlide(slide, movie) {
        const title = movie?.title || "Beast Movies";
        const year = movie?.year || "Featured";
        const category = movie?.category || "Cinema";
        const language = movie?.language || "Tamil";
        const copy = movie ? storyPreview(movie, 190) : "Handpicked cinema, bold posters, fast browsing, and a cleaner admin panel.";
        const url = movie ? movieUrl(movie) : slide.url;

        return `
            <article class="slide">
                <div class="slide-media">${imageTag(slide.image || movie?.image, title)}</div>
                <div class="slide-content">
                    <p class="eyebrow">Featured Rotation</p>
                    <h1>${escapeHtml(title)}</h1>
                    <div class="slide-meta">
                        <span class="badge hot">${escapeHtml(year)}</span>
                        <span class="badge">${escapeHtml(category)}</span>
                        <span class="badge">${escapeHtml(language)}</span>
                    </div>
                    <p class="slide-copy">${escapeHtml(copy)}</p>
                    <div class="hero-actions">
                        <a class="cta" href="${escapeHtml(url)}">Watch Now</a>
                        <a class="ghost-cta" href="search.html">Explore Catalog</a>
                    </div>
                </div>
            </article>
        `;
    }

    function initSlider(slides, movies) {
        const slider = document.getElementById("heroSlider");
        const stage = document.getElementById("heroSlides");
        const dots = document.getElementById("heroDots");
        if (!slider || !stage || !dots) return;

        const movieById = new Map(movies.map((movie) => [String(movie.id), movie]));
        const prepared = slides.length
            ? slides.slice(0, 6).map((slide) => ({ slide, movie: movieById.get(String(slide.rewardId)) }))
            : movies.slice(0, 6).map((movie) => ({ slide: { image: movie.image, url: movieUrl(movie), rewardId: movie.id }, movie }));

        let active = 0;
        let timer = null;

        stage.innerHTML = prepared.map((entry) => buildSlide(entry.slide, entry.movie)).join("");
        dots.innerHTML = prepared.map((_, index) => `<button class="slider-dot" type="button" data-slide-dot="${index}" aria-label="Go to slide ${index + 1}"></button>`).join("");

        const slideNodes = $$(".slide", stage);
        const dotNodes = $$(".slider-dot", dots);

        function show(index) {
            active = (index + slideNodes.length) % slideNodes.length;
            slideNodes.forEach((node, nodeIndex) => node.classList.toggle("active", nodeIndex === active));
            dotNodes.forEach((node, nodeIndex) => node.classList.toggle("active", nodeIndex === active));
        }

        function start() {
            clearInterval(timer);
            timer = setInterval(() => show(active + 1), 5200);
        }

        $("[data-slide-prev]", slider)?.addEventListener("click", () => {
            show(active - 1);
            start();
        });

        $("[data-slide-next]", slider)?.addEventListener("click", () => {
            show(active + 1);
            start();
        });

        dotNodes.forEach((dot) => {
            dot.addEventListener("click", () => {
                show(Number(dot.dataset.slideDot));
                start();
            });
        });

        if (slideNodes.length) {
            show(0);
            start();
        }
    }

    async function initHome() {
        const [movies, slides] = await Promise.all([getMovies(), getSlider()]);
        const sorted = [...movies].sort((a, b) => Number(b.id) - Number(a.id));

        renderStats(movies);
        initSlider(slides, movies);
        renderSection("latestMovies", sorted, null, null, 12);
        renderSection("tamilMovies", movies, "Tamil", "2026", 10);
        renderSection("hollywoodMovies", movies, "Hollywood", "2025", 10);
    }

    async function initList() {
        const movies = await getMovies();
        const params = new URLSearchParams(location.search);
        const category = params.get("category");
        const year = params.get("year");
        const title = document.getElementById("listTitle");
        const count = document.getElementById("listCount");
        const target = document.getElementById("movieList");

        const filtered = movies.filter((movie) =>
            (!category || movie.category === category) &&
            (!year || movie.year === String(year))
        );

        if (title) {
            title.textContent = [year, category, "Movies"].filter(Boolean).join(" ");
        }

        if (count) {
            count.textContent = `${filtered.length} title${filtered.length === 1 ? "" : "s"} available`;
        }

        if (!target) return;
        target.innerHTML = filtered.length
            ? filtered.map(renderListCard).join("")
            : `<div class="empty-state">No titles match this collection.</div>`;
    }

    async function initSearch() {
        const movies = await getMovies();
        const target = document.getElementById("searchResults");
        const input = document.getElementById("searchInput");
        const year = document.getElementById("yearFilter");
        const category = document.getElementById("categoryFilter");
        const count = document.getElementById("searchCount");

        const years = [...new Set(movies.map((movie) => movie.year).filter(Boolean))].sort((a, b) => b.localeCompare(a));
        const categories = [...new Set(movies.map((movie) => movie.category).filter(Boolean))].sort();

        if (year) {
            year.innerHTML = `<option value="">All years</option>${years.map((item) => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`).join("")}`;
        }

        if (category) {
            category.innerHTML = `<option value="">All categories</option>${categories.map((item) => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`).join("")}`;
        }

        function apply() {
            const query = input.value.trim().toLowerCase();
            const yearValue = year.value;
            const categoryValue = category.value;

            const filtered = movies.filter((movie) => {
                const haystack = [movie.title, movie.director, movie.starring, movie.language, movie.category, movie.year].join(" ").toLowerCase();
                return (!query || haystack.includes(query)) &&
                    (!yearValue || movie.year === yearValue) &&
                    (!categoryValue || movie.category === categoryValue);
            });

            if (count) {
                count.textContent = `${filtered.length} result${filtered.length === 1 ? "" : "s"}`;
            }

            target.innerHTML = filtered.length
                ? filtered.map(renderMovieCard).join("")
                : `<div class="empty-state">No movies found. Try another title, year, or category.</div>`;
        }

        [input, year, category].forEach((control) => control?.addEventListener("input", apply));
        [year, category].forEach((control) => control?.addEventListener("change", apply));
        apply();
    }

    async function initWatch() {
        const movies = await getMovies();
        const params = new URLSearchParams(location.search);
        const id = params.get("reward") || params.get("id");
        const movie = movies.find((item) => String(item.id) === String(id)) || movies[0];
        const target = document.getElementById("watchMount");

        if (!movie || !target) {
            renderEmpty(target, "Movie not found.");
            return;
        }

        document.title = `${movie.title} - Beast Movies`;
        const seoDescription = `${movie.title} on Beast Movies, a Tamil movies streaming platform for Tamil Nadu people with Tamil cinema and dubbed movie collections.`;
        setPageDescription(seoDescription);
        setMeta('meta[property="og:title"]', `${movie.title} - Beast Movies`);
        setMeta('meta[name="twitter:title"]', `${movie.title} - Beast Movies`);
        setMeta('meta[property="og:image"]', resolveAssetPath(movie.image));

        const sources = getVideoSources(movie);
        const defaultSource = sources.find((source) => source.key === "720p") || sources[0];

        target.style.setProperty("--watch-bg", `url("${resolveAssetPath(movie.image)}")`);
        target.innerHTML = `
            <div class="watch-inner">
                <div class="watch-poster">${imageTag(movie.image, movie.title)}</div>
                <div class="watch-copy">
                    <p class="eyebrow">Now Showing</p>
                    <h1 class="watch-title">${escapeHtml(movie.title)}</h1>
                    <div class="movie-meta">
                        <span class="badge hot">${escapeHtml(movie.year)}</span>
                        <span class="badge">${escapeHtml(movie.category)}</span>
                        <span class="badge">${escapeHtml(movie.language)}</span>
                        <span class="badge">${escapeHtml(movie.duration)}</span>
                    </div>
                    <p class="watch-story">${escapeHtml(movie.story)}</p>
                    <div class="watch-actions">
                        <a class="cta" href="#beastPlayer">Play in Site</a>
                        <a class="ghost-cta" href="search.html">More Movies</a>
                    </div>
                </div>
            </div>
        `;

        const details = document.getElementById("watchDetails");
        if (details) {
            details.innerHTML = `
                <div class="detail-grid">
                    <div class="detail-item"><span>Release</span><strong>${escapeHtml(movie.release)}</strong></div>
                    <div class="detail-item"><span>Director</span><strong>${escapeHtml(movie.director)}</strong></div>
                    <div class="detail-item"><span>Starring</span><strong>${escapeHtml(movie.starring)}</strong></div>
                    <div class="detail-item"><span>Language</span><strong>${escapeHtml(movie.language)}</strong></div>
                </div>
                <div class="player-shell" id="beastPlayer">
                    <div class="player-topline">
                        <div>
                            <span class="eyebrow player-eyebrow">Beast Player</span>
                            <h2>${escapeHtml(movie.title)}</h2>
                        </div>
                        <span class="badge hot" id="activeQualityLabel">${escapeHtml(defaultSource?.label || "No source")}</span>
                    </div>
                    <div class="video-frame">
                        ${defaultSource ? `
                            <video id="movieVideo" poster="${escapeHtml(movie.image)}" preload="metadata" playsinline>
                                <source src="${escapeHtml(defaultSource.url)}" type="video/mp4">
                            </video>
                            <button class="big-play" type="button" data-player-play aria-label="Play movie">
                                <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                            </button>
                        ` : `<div class="empty-state">No playable video source is available for this movie.</div>`}
                    </div>
                    ${defaultSource ? `
                        <div class="player-controls">
                            <button class="player-button" type="button" data-player-play>Play</button>
                            <div class="time-readout"><span id="currentTime">0:00</span> / <span id="durationTime">0:00</span></div>
                            <input class="seek-slider" id="seekSlider" type="range" min="0" max="100" value="0" aria-label="Seek video">
                            <label class="volume-wrap">
                                <span>Volume</span>
                                <input id="volumeSlider" type="range" min="0" max="1" step="0.05" value="1" aria-label="Volume">
                            </label>
                            <select class="player-select" id="speedSelect" aria-label="Playback speed">
                                <option value="0.5">0.5x</option>
                                <option value="0.75">0.75x</option>
                                <option value="1" selected>1x</option>
                                <option value="1.25">1.25x</option>
                                <option value="1.5">1.5x</option>
                                <option value="2">2x</option>
                            </select>
                            <button class="player-button" type="button" id="pipButton">PiP</button>
                            <button class="player-button" type="button" id="fullscreenButton">Fullscreen</button>
                        </div>
                    ` : ""}
                    <div class="quality-row">
                        ${sources.map((source) => `
                            <button class="quality-button ${source.key === defaultSource?.key ? "primary" : ""}" type="button" data-quality="${escapeHtml(source.key)}" data-src="${escapeHtml(source.url)}">${escapeHtml(source.label)}</button>
                        `).join("")}
                    </div>
                    <div class="download-row">
                        ${sources.map((source) => `
                            <a class="ghost-cta" href="${escapeHtml(source.url)}" download target="_blank" rel="noreferrer">Download ${escapeHtml(source.label)}</a>
                        `).join("")}
                    </div>
                </div>
            `;
            initAdvancedPlayer(movie, sources, defaultSource);
        }
    }

    function initAdvancedPlayer(movie, sources, defaultSource) {
        const video = document.getElementById("movieVideo");
        if (!video || !defaultSource) return;

        const playButtons = $$("[data-player-play]");
        const seekSlider = document.getElementById("seekSlider");
        const volumeSlider = document.getElementById("volumeSlider");
        const speedSelect = document.getElementById("speedSelect");
        const currentTime = document.getElementById("currentTime");
        const durationTime = document.getElementById("durationTime");
        const fullscreenButton = document.getElementById("fullscreenButton");
        const pipButton = document.getElementById("pipButton");
        const activeQuality = document.getElementById("activeQualityLabel");

        const formatTime = (seconds) => {
            if (!Number.isFinite(seconds)) return "0:00";
            const mins = Math.floor(seconds / 60);
            const secs = Math.floor(seconds % 60).toString().padStart(2, "0");
            return `${mins}:${secs}`;
        };

        const updatePlayText = () => {
            playButtons.forEach((button) => {
                if (button.classList.contains("big-play")) {
                    button.classList.toggle("hidden", !video.paused);
                } else {
                    button.textContent = video.paused ? "Play" : "Pause";
                }
            });
        };

        playButtons.forEach((button) => {
            button.addEventListener("click", () => {
                if (video.paused) {
                    video.play().catch(() => {});
                } else {
                    video.pause();
                }
            });
        });

        video.addEventListener("click", () => {
            if (video.paused) video.play().catch(() => {});
            else video.pause();
        });

        video.addEventListener("play", updatePlayText);
        video.addEventListener("pause", updatePlayText);
        video.addEventListener("loadedmetadata", () => {
            durationTime.textContent = formatTime(video.duration);
        });
        video.addEventListener("timeupdate", () => {
            currentTime.textContent = formatTime(video.currentTime);
            if (video.duration && seekSlider) {
                seekSlider.value = String((video.currentTime / video.duration) * 100);
            }
        });

        seekSlider?.addEventListener("input", () => {
            if (video.duration) {
                video.currentTime = (Number(seekSlider.value) / 100) * video.duration;
            }
        });

        volumeSlider?.addEventListener("input", () => {
            video.volume = Number(volumeSlider.value);
        });

        speedSelect?.addEventListener("change", () => {
            video.playbackRate = Number(speedSelect.value);
        });

        fullscreenButton?.addEventListener("click", () => {
            const frame = video.closest(".player-shell") || video;
            if (document.fullscreenElement) {
                document.exitFullscreen();
            } else if (frame.requestFullscreen) {
                frame.requestFullscreen();
            }
        });

        pipButton?.addEventListener("click", async () => {
            if (!document.pictureInPictureEnabled || video.disablePictureInPicture) return;
            try {
                if (document.pictureInPictureElement) {
                    await document.exitPictureInPicture();
                } else {
                    await video.requestPictureInPicture();
                }
            } catch (error) {
                console.warn("Picture-in-picture unavailable", error);
            }
        });

        $$("[data-quality]").forEach((button) => {
            button.addEventListener("click", () => {
                const src = button.dataset.src;
                const wasPlaying = !video.paused;
                const current = video.currentTime;
                video.src = src;
                video.poster = movie.image;
                video.load();
                video.addEventListener("loadedmetadata", () => {
                    if (current < video.duration) video.currentTime = current;
                    if (wasPlaying) video.play().catch(() => {});
                }, { once: true });
                $$("[data-quality]").forEach((item) => item.classList.remove("primary"));
                button.classList.add("primary");
                if (activeQuality) activeQuality.textContent = button.textContent;
            });
        });

        updatePlayText();
    }

    async function initYears() {
        const movies = await getMovies();
        const target = document.getElementById("yearsBoard");
        if (!target) return;

        const categories = ["Tamil", "Hollywood"];
        const years = [...new Set(movies.map((movie) => movie.year).filter(Boolean))].sort((a, b) => b.localeCompare(a));
        const tiles = [];

        categories.forEach((category) => {
            years.forEach((year) => {
                const count = movies.filter((movie) => movie.category === category && movie.year === year).length;
                if (count) {
                    tiles.push(`
                        <a class="year-tile" href="list.html?category=${encodeURIComponent(category)}&year=${encodeURIComponent(year)}">
                            <strong>${escapeHtml(year)} ${escapeHtml(category)}</strong>
                            <span>${count} title${count === 1 ? "" : "s"}</span>
                        </a>
                    `);
                }
            });
        });

        target.innerHTML = tiles.join("");
    }

    async function boot() {
        bindNav();
        setActiveNav();
        setPageDescription(document.head.querySelector('meta[name="description"]')?.content || SITE_DESCRIPTION);

        const page = document.body.dataset.page;
        try {
            if (page === "home") await initHome();
            if (page === "list") await initList();
            if (page === "search") await initSearch();
            if (page === "watch") await initWatch();
            if (page === "years") await initYears();
        } catch (error) {
            console.error(error);
            const mount = document.querySelector("[data-error-mount]") || document.querySelector("main");
            renderEmpty(mount, "The catalog could not be loaded. Start the site with a local web server and try again.");
        }
    }

    window.BeastMovies = {
        getMovies,
        getSlider,
        normalizeMovie,
        normalizeSlide,
        keys: { movies: MOVIES_KEY, slider: SLIDER_KEY }
    };

    document.addEventListener("DOMContentLoaded", boot);
})();
