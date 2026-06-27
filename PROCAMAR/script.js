// YOUTUBE GLOBAL PLEER O'ZGARUVCHISI
let ytPlayer = null;

// YouTube Iframe API skriptini dinamik yuklash
(function() {
    const tag = document.createElement('script');
    tag.src = "https://www.youtube.com/iframe_api";
    const firstScriptTag = document.getElementsByTagName('script')[0];
    firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
})();

// YouTube API tayyor bo'lganda avtomatik ishga tushadi
function onYouTubeIframeAPIReady() {
    ytPlayer = new YT.Player('yt-player-container', {
        height: '0',
        width: '0',
        videoId: '',
        playerVars: {
            'playsinline': 1,
            'controls': 0,
            'disablekb': 1,
            'rel': 0
        },
        events: {
            'onStateChange': onPlayerStateChange
        }
    });
}

// Qo'shiq tugaganda avtomatik keyingisiga o'tish drayveri
function onPlayerStateChange(event) {
    if (event.data === YT.PlayerState.ENDED) {
        if (isRepeat) {
            if (ytPlayer) ytPlayer.playVideo();
        } else {
            playNext();
        }
    }
}

// APLIKATSIYA SOZLAMALARI VA API
const API_KEY = "AIzaSyCthCkVCs9jlElA_LCLKPpJ1I5o47V9qKo";

// LOCALSTORAGE XOTIRA TIZIMI
let followedArtists = JSON.parse(localStorage.getItem("followed_artists")) || [];
let favorites = JSON.parse(localStorage.getItem("favorites")) || [];
let recents = JSON.parse(localStorage.getItem("recents")) || [];
let activeModalArtistId = null;
let currentPlaylist = [];
let currentTrackIndex = 0;
let isPlaying = false;
let isRepeat = false;
let progressTimer = null;

window.addEventListener("DOMContentLoaded", () => {
    // Mavzuni yuklash
    const theme = localStorage.getItem("theme") || "dark";
    document.documentElement.setAttribute("data-theme", theme);
    
    // Asosiy feedni yuklash
    loadFeed("Popular music 2026 hits");
    
    // Xotiradan ma'lumotlarni yuklash va vizual chiqarish
    renderFavorites();
    renderRecents();
    if (typeof renderCapsules === "function") renderCapsules();
    
    // Artistlar ro'yxatini chiqarish
    renderArtists(ARTISTS_DATA);

    // Omnibar uchun Enter tugmasi
    const omniInput = document.getElementById("omniInput");
    if(omniInput) {
        omniInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") processCommand();
        });
    }
});

// TABLARNI ALMASHTIRISH (Xavfsiz va silliq holatda)
function switchTab(tabId, element = null) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active-tab'));
    document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
    
    const targetTab = document.getElementById(`tab-${tabId}`);
    if (targetTab) targetTab.classList.add('active-tab');
    
    if (element) {
        element.classList.add('active');
    } else if (typeof event !== 'undefined' && event && event.currentTarget) {
        event.currentTarget.classList.add('active');
    } else {
        const firstBtn = document.querySelector(`.nav-btn[onclick*="${tabId}"]`);
        if (firstBtn) firstBtn.classList.add('active');
    }
    
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// OMNIBAR PANELIGA NAMUNA MATNLARNI QO'YISH
function setOmni(text) {
    const omniInput = document.getElementById("omniInput");
    if(omniInput) {
        omniInput.value = text;
        omniInput.focus();
    }
}

// THEME TOGGLE (KUN/TUN REJIM)
function toggleTheme() {
    const root = document.documentElement;
    const isDark = root.getAttribute("data-theme") === "dark";
    const newTheme = isDark ? "light" : "dark";
    root.setAttribute("data-theme", newTheme);
    localStorage.setItem("theme", newTheme);
}

// ========================================================
// YOUTUBE API VA ASOSIY QIDIRUV TIZIMI (LOADFEED)
// ========================================================
async function loadFeed(query, title = "⚡ Trendlar va Yangiliklar") {
    const grid = document.getElementById("main-feed");
    const feedTitle = document.getElementById("feed-title");
    if (feedTitle) feedTitle.textContent = title;
    if (!grid) return;

    grid.innerHTML = '<p style="color:var(--text-secondary); grid-column: 1/-1;">Musiqalar qidirilmoqda...</p>';

    try {
        const res = await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=15&q=${encodeURIComponent(query)}&type=video&videoCategoryId=10&key=${API_KEY}`);
        if (!res.ok) throw new Error("API Limit");
        const data = await res.json();
        
        if (data && data.items && data.items.length > 0) {
            currentPlaylist = data.items.map(item => ({
                id: item.id.videoId,
                title: item.snippet.title,
                channel: item.snippet.channelTitle,
                img: item.snippet.thumbnails.high ? item.snippet.thumbnails.high.url : item.snippet.thumbnails.medium.url
            }));
            renderGrid(currentPlaylist, grid);
        } else {
            grid.innerHTML = '<p style="color:var(--text-secondary); grid-column:1/-1;">Hech narsa topilmadi.</p>';
        }
    } catch (e) {
        grid.innerHTML = '<p style="color:var(--text-secondary); grid-column:1/-1;">YouTube API limiti tugadi yoki xatolik. Birozdan so\'ng urining.</p>';
    }
}

function renderGrid(tracks, container) {
    container.innerHTML = tracks.map((track, index) => {
        return `
        <div class="track-card" onclick="playTrackFromPlaylist(${index})">
            <div class="card-img-wrapper">
                <img src="${track.img}" alt="cover">
                <button class="play-overlay">▶</button>
            </div>
            <div class="track-info">
                <h4 title="${track.title}">${track.title}</h4>
                <p>${track.channel}</p>
            </div>
            <button class="fav-card-btn" onclick="event.stopPropagation(); toggleFavorite('${track.id}', '${track.title.replace(/'/g, "\\'")}', '${track.channel.replace(/'/g, "\\'")}', '${track.img}')">❤️</button>
        </div>
        `;
    }).join('');
}

// HUDUDIY TRENDLAR LOGIKASI (429/CORS BLOKDAN HIMOYA QILINGAN)
async function loadGeoTrends() {
    switchTab('explore');
    const feedTitle = document.getElementById("feed-title");
    if (feedTitle) feedTitle.textContent = "🌐 Hududingiz aniqlanmoqda...";
    
    let countryName = "O'zbekiston";

    try {
        const geoRes = await fetch("https://ipapi.co/json/").catch(() => null);
        if (geoRes && geoRes.ok) {
            const geoData = await geoRes.json();
            if (geoData && geoData.country_name) {
                countryName = geoData.country_name;
            }
        }
    } catch (err) {
        console.log("STANDART: O'zbekiston tanlandi");
    }

    loadFeed(`${countryName} top music hits`, `🔥 Trendlar: ${countryName}`);
}

// AI DETECTIVE VA QIDIRUV BUYRUG'INI BAJARISH
function processCommand() {
    const input = document.getElementById("omniInput").value.trim();
    if (!input) return;

    let query = input;
    let title = "🔍 Qidiruv natijalari";

    if (input.toLowerCase().includes("moshina") || input.toLowerCase().includes("kostyum") || input.length > 20) {
        title = "🕵️‍♂️ AI Detective: Topilgan musiqalar";
        query = input.replace(/(bor edi|chiqqan|aytgan|erkak|ayol|bitta|qoshiq|musiqa|nomi|esdan chiqdi)/gi, "").trim();
        query = query + " official music video klip";
    }

    if (input.toLowerCase().includes("ai dj")) {
        query = input.replace(/ai dj:?/gi, "").trim() + " aesthetic audio mix";
        title = "🤖 AI DJ: Maxsus oqim";
    }

    switchTab('explore');
    loadFeed(query, title);
}

// ========================================================
// ARTISTLAR, ALBOMYAR VA QO'SHIQLAR BAZASI (XATOSIZ BRAND NEW RASMLAR)
// ========================================================
const ARTISTS_DATA = [
    { id: "a1", name: "Janob Rasul", genre: "Pop", country: "O'zbekiston", listeners: "1.2M", followers: "450K", songsCount: 3, albumsCount: 1, isVerified: true, img: "https://r-b.uz/uploads/singers/1716382103_janob-rasul.jpg", cover: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1000", bio: "O'zbek estrada musiqasining o'ziga xos yo'nalishga ega xitmeysteri.", createdYear: 2015 },
    { id: "a2", name: "Konsta", genre: "Rap", country: "O'zbekiston", listeners: "2.5M", followers: "980K", songsCount: 3, albumsCount: 1, isVerified: true, img: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400", cover: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=1000", bio: "Chuqur ijtimoiy-falsafiy matnlari bilan tanilgan o'zbek repperi.", createdYear: 2018 },
    { id: "a3", name: "The Weeknd", genre: "R&B", country: "Kanada", listeners: "115M", followers: "75M", songsCount: 3, albumsCount: 1, isVerified: true, img: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400", cover: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=1000", bio: "Global miqyosdagi eng mashhur R&B va Pop yulduzi.", createdYear: 2010 },
    { id: "a4", name: "Billie Eilish", genre: "Pop", country: "AQSH", listeners: "92M", followers: "54M", songsCount: 3, albumsCount: 1, isVerified: true, img: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400", cover: "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=1000", bio: "Oskar va ko'plab Gremmi mukofotlari sohibasi.", createdYear: 2016 },
    { id: "a5", name: "Eminem", genre: "Rap", country: "AQSH", listeners: "78M", followers: "68M", songsCount: 3, albumsCount: 1, isVerified: true, img: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400", cover: "https://images.unsplash.com/photo-1487180142328-054b783fc471?w=1000", bio: "Rap olamining tirik afsonasi.", createdYear: 1996 },
    { id: "a6", name: "Daft Punk", genre: "Electro", country: "Fransiya", listeners: "52M", followers: "18M", songsCount: 3, albumsCount: 1, isVerified: true, img: "https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=400", cover: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=1000", bio: "Elektron musiqani o'zgartirgan afsonaviy fransuz dueti.", createdYear: 1993 }
];

const ALBUMS_DATA = [
    { id: "al1", artistId: "a2", name: "Inson", year: 2022, img: "https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=300" },
    { id: "al2", artistId: "a1", name: "Qizil Moshina", year: 2021, img: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300" },
    { id: "al3", artistId: "a3", name: "After Hours", year: 2020, img: "https://images.unsplash.com/photo-1583244154343-f551db9f17a6?w=300" },
    { id: "al4", artistId: "a4", name: "HIT ME HARD AND SOFT", year: 2024, img: "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=300" }
];

const SONGS_DATA = [
    { id: "s1", artistId: "a1", albumId: "al2", name: "Qizil Moshina", duration: "3:24" },
    { id: "s2", artistId: "a1", albumId: "al2", name: "Yondiradi", duration: "3:40" },
    { id: "s4", artistId: "a2", albumId: "al1", name: "Inson", duration: "4:05" },
    { id: "s5", artistId: "a2", albumId: "al1", name: "O'zbekistonlik", duration: "3:50" },
    { id: "s7", artistId: "a3", albumId: "al3", name: "Blinding Lights", duration: "3:20" },
    { id: "s10", artistId: "a4", albumId: "al4", name: "LUNCH", duration: "3:00" }
];

function renderArtists(artists) {
    const container = document.getElementById("artists-container");
    if(!container) return;
    
    container.innerHTML = artists.map(artist => {
        const isFollowed = followedArtists.includes(artist.id);
        return `
        <div class="artist-card" onclick="openArtistProfile('${artist.id}')">
            <div class="avatar-container">
                <img src="${artist.img}" class="artist-avatar" alt="${artist.name}" onerror="this.src='https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=400'">
                <div class="card-play-btn" onclick="event.stopPropagation(); quickPlayArtist('${artist.id}')">▶</div>
            </div>
            <h4>${artist.name} ${artist.isVerified ? '<span class="verified-icon">✔️</span>' : ''}</h4>
            <p class="meta-text">${artist.genre} • ${artist.country}</p>
            <div class="card-btn-group" onclick="event.stopPropagation()">
                <button class="mini-btn" onclick="openArtistProfile('${artist.id}')">Ko'rish</button>
                <button class="mini-btn ${isFollowed ? 'following-active' : 'primary'}" id="follow-card-${artist.id}" onclick="toggleFollowArtist('${artist.id}')">
                    ${isFollowed ? 'Following ✔️' : 'Follow'}
                </button>
            </div>
        </div>
        `;
    }).join('');
}

function filterArtists() {
    const searchVal = document.getElementById("artistSearch").value.toLowerCase().trim();
    const genreVal = document.getElementById("genreFilter").value;
    const countryVal = document.getElementById("countryFilter").value;
    const sortVal = document.getElementById("sortFilter").value;

    let filtered = [...ARTISTS_DATA];
    if(searchVal) filtered = filtered.filter(a => a.name.toLowerCase().includes(searchVal));
    if(genreVal !== "all") filtered = filtered.filter(a => a.genre === genreVal);
    if(countryVal !== "all") filtered = filtered.filter(a => a.country === countryVal);

    if(sortVal === "az") filtered.sort((a,b) => a.name.localeCompare(b.name));
    else if(sortVal === "popular") filtered.sort((a,b) => parseFloat(b.listeners) - parseFloat(a.listeners));
    
    renderArtists(filtered);
}

function toggleFollowArtist(id) {
    if(followedArtists.includes(id)) {
        followedArtists = followedArtists.filter(item => item !== id);
        showToast("Kuzatish bekor qilindi");
    } else {
        followedArtists.push(id);
        showToast("Artistga obuna bo'lindi! ❤️");
    }
    localStorage.setItem("followed_artists", JSON.stringify(followedArtists));
    
    const cardBtn = document.getElementById(`follow-card-${id}`);
    if(cardBtn) {
        const isNowFollowed = followedArtists.includes(id);
        cardBtn.classList.toggle("primary", !isNowFollowed);
        cardBtn.classList.toggle("following-active", isNowFollowed);
        cardBtn.textContent = isNowFollowed ? 'Following ✔️' : 'Follow';
    }
    if(activeModalArtistId === id) {
        const modalBtn = document.getElementById("modal-follow-btn");
        if(modalBtn) {
            const isNowFollowed = followedArtists.includes(id);
            modalBtn.textContent = isNowFollowed ? 'Following ✔️' : 'Follow';
            modalBtn.classList.toggle("following-active", isNowFollowed);
        }
    }
}

function handleModalFollow() {
    if(activeModalArtistId) toggleFollowArtist(activeModalArtistId);
}

function openArtistProfile(id) {
    const artist = ARTISTS_DATA.find(a => a.id === id);
    if(!artist) return;
    activeModalArtistId = id;

    document.getElementById("modal-name").textContent = artist.name;
    document.getElementById("modal-avatar").src = artist.img;
    document.getElementById("modal-cover").style.backgroundImage = `url('${artist.cover}')`;
    document.getElementById("modal-meta").textContent = `${artist.genre} • ${artist.country}`;
    document.getElementById("modal-bio").textContent = artist.bio;
    
    const modalBtn = document.getElementById("modal-follow-btn");
    if(modalBtn) {
        const isFollowed = followedArtists.includes(id);
        modalBtn.textContent = isFollowed ? 'Following ✔️' : 'Follow';
        modalBtn.classList.toggle("following-active", isFollowed);
    }

    const artistSongs = SONGS_DATA.filter(s => s.artistId === id);
    document.getElementById("modal-songs-list").innerHTML = artistSongs.map((song, idx) => `
        <div class="modal-song-row" onclick="playTrack('${song.id}', '${song.name.replace(/'/g, "\\'")}', '${artist.name.replace(/'/g, "\\'")}', '${artist.img}')">
            <div class="song-left">
                <span>${idx + 1}</span>
                <div class="song-name-box"><h4>${song.name}</h4><p>${artist.name}</p></div>
            </div>
            <div class="song-duration">${song.duration}</div>
        </div>
    `).join('');

    const artistAlbums = ALBUMS_DATA.filter(al => al.artistId === id);
    document.getElementById("modal-albums-grid").innerHTML = artistAlbums.map(album => `
        <div class="album-mini-card">
            <img src="${album.img}">
            <h5>${album.name}</h5><span>${album.year}</span>
        </div>
    `).join('');

    toggleArtistModal(true);
}

function toggleArtistModal(show) {
    const modal = document.getElementById("artist-modal");
    if(modal) {
        if(show) modal.classList.add("open");
        else modal.classList.remove("open");
    }
}

function closeArtistModal(e) {
    if(e.target.classList.contains("modal-overlay")) toggleArtistModal(false);
}

function quickPlayArtist(id) {
    const artistSongs = SONGS_DATA.filter(s => s.artistId === id);
    const artist = ARTISTS_DATA.find(a => a.id === id);
    if(artistSongs.length > 0 && artist) playTrack(artistSongs[0].id, artistSongs[0].name, artist.name, artist.img);
}

function shufflePlayArtist() {
    if(activeModalArtistId) {
        const artistSongs = SONGS_DATA.filter(s => s.artistId === activeModalArtistId);
        const artist = ARTISTS_DATA.find(a => a.id === activeModalArtistId);
        if(artistSongs.length > 0 && artist) {
            const randomSong = artistSongs[Math.floor(Math.random() * artistSongs.length)];
            playTrack(randomSong.id, randomSong.name, artist.name, artist.img);
            toggleArtistModal(false);
        }
    }
}

// ========================================================
// PLEER INTEGRATSIYASI (HTML ID-LARIGA TO'LIQ MOSLANDI)
// ========================================================
function playTrack(id, title, channel, img) {
    const player = document.getElementById("bottom-player");
    if (player) player.classList.remove("player-hidden");
    
    const pCover = document.getElementById("player-cover");
    const pTitle = document.getElementById("player-title");
    const pArtist = document.getElementById("player-artist");

    if (pCover) pCover.src = img;
    if (pTitle) pTitle.textContent = title;
    if (pArtist) pArtist.textContent = channel;
    
    // ====== HAQIQIY AUDIO IJRO LOGIKASI ======
    if (ytPlayer && typeof ytPlayer.loadVideoById === 'function') {
        ytPlayer.loadVideoById(id);
        isPlaying = true;
        const btn = document.getElementById("btn-play");
        if (btn) btn.textContent = "⏸";
        startProgressSimulation(); // Vaqt shkalasini ishga tushirish
    } else {
        console.log("YouTube Player hali to'liq yuklanmadi, qayta urinilmoqda...");
        setTimeout(() => playTrack(id, title, channel, img), 1000);
    }
    // =========================================

    const trackObj = { id, title, channel, img, timestamp: Date.now() };
    recents = recents.filter(t => t.id !== id);
    recents.unshift(trackObj);
    if (recents.length > 10) recents.pop();
    localStorage.setItem("recents", JSON.stringify(recents));
    renderRecents();

    showToast(`Ijro etilmoqda: ${title}`);
}

function playTrackFromPlaylist(idx) {
    currentTrackIndex = idx;
    const track = currentPlaylist[idx];
    if(track) playTrack(track.id, track.title, track.channel, track.img);
}

function toggleFavorite(id, title, channel, img) {
    const exists = favorites.find(t => t.id === id);
    if (exists) {
        favorites = favorites.filter(t => t.id !== id);
        showToast("Sevimlilardan olib tashlandi");
    } else {
        favorites.push({ id, title, channel, img });
        showToast("Musiqa sevimlilarga qo'shildi! ❤️");
    }
    localStorage.setItem("favorites", JSON.stringify(favorites));
    renderFavorites();
}

function renderFavorites() {
    const container = document.getElementById("favorites-feed");
    if (!container) return;
    if (favorites.length === 0) {
        container.innerHTML = `<p style="color:var(--text-secondary); padding: 20px;">Sevimlilar ro'yxati hozircha bo'sh.</p>`;
        return;
    }
    container.innerHTML = favorites.map(track => `
        <div class="mini-track" onclick="playTrack('${track.id}', '${track.title.replace(/'/g, "\\'")}', '${track.channel.replace(/'/g, "\\'")}', '${track.img}')">
            <img src="${track.img}" alt="cover">
            <div class="mini-info"><h4>${track.title}</h4><p>${track.channel}</p></div>
        </div>
    `).join('');
}

function renderRecents() {
    const container = document.getElementById("recents-feed");
    if (!container) return;
    if (recents.length === 0) {
        container.innerHTML = `<p style="color:var(--text-secondary); padding: 20px;">Yaqinda tinglanganlar mavjud emas.</p>`;
        return;
    }
    container.innerHTML = recents.map(track => `
        <div class="mini-track" onclick="playTrack('${track.id}', '${track.title.replace(/'/g, "\\'")}', '${track.channel.replace(/'/g, "\\'")}', '${track.img}')">
            <img src="${track.img}" alt="cover">
            <div class="mini-info"><h4>${track.title}</h4><p>${track.channel}</p></div>
        </div>
    `).join('');
}

function showToast(msg) {
    const root = document.getElementById("toast-root");
    if(!root) return;
    const toast = document.createElement("div");
    toast.className = "toast-msg";
    toast.textContent = msg;
    root.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}
// ========================================================
// HAQIQIY IJRO ETISH VA PLEERNI BOSHQARISH TIZIMI
// ========================================================

// Pleerni chalish yoki to'xtatish (Play / Pause)
function togglePlay() {
    const btn = document.getElementById("btn-play");
    if (!btn || !ytPlayer) return;

    if (isPlaying) {
        isPlaying = false;
        btn.textContent = "▶";
        if (typeof ytPlayer.pauseVideo === 'function') ytPlayer.pauseVideo();
        clearInterval(progressTimer);
    } else {
        isPlaying = true;
        btn.textContent = "⏸";
        if (typeof ytPlayer.playVideo === 'function') ytPlayer.playVideo();
        startProgressSimulation();
    }
}

function setVolume(value) {
    if (ytPlayer && typeof ytPlayer.setVolume === 'function') {
        ytPlayer.setVolume(value); // YouTube ichidagi ovozni o'zgartiradi
    }
    const volIcon = document.querySelector(".vol-icon");
    if (volIcon) {
        if (value == 0) volIcon.textContent = "🔇";
        else if (value < 40) volIcon.textContent = "🔈";
        else if (value < 80) volIcon.textContent = "🔉";
        else volIcon.textContent = "🔊";
    }
}
// Tasodifiy ijro rejimini yoqish/o'chirish (Shuffle)
function toggleShuffle() {
    const btn = document.getElementById("btn-shuffle");
    if (!btn) return;
    
    // Simulyatsiya uchun holatni o'zgartirish
    btn.classList.toggle("active");
    const isActive = btn.classList.contains("active");
    showToast(isActive ? "Tasodifiy ijro yoqildi 🔀" : "Tasodifiy ijro o'chirildi");
}

// Qayta chalish rejimini yoqish/o'chirish (Repeat)
function toggleRepeat() {
    isRepeat = !isRepeat;
    const btn = document.getElementById("btn-repeat");
    if (btn) btn.classList.toggle("active", isRepeat);
    showToast(isRepeat ? "Takrorlash rejimi yoqildi 🔁" : "Takrorlash o'chirildi");
}

// Keyingi qo'shiqqa o'tish (Next)
function playNext() {
    if (currentPlaylist.length === 0) return;
    
    // Agar shuffle yoqilgan bo'lsa tasodifiy trek tanlaydi
    const isShuffleActive = document.getElementById("btn-shuffle")?.classList.contains("active");
    if (isShuffleActive) {
        currentTrackIndex = Math.floor(Math.random() * currentPlaylist.length);
    } else {
        currentTrackIndex = (currentTrackIndex + 1) % currentPlaylist.length;
    }
    
    playTrackFromPlaylist(currentTrackIndex);
}

// Oldingi qo'shiqqa qaytish (Prev)
function playPrev() {
    if (currentPlaylist.length === 0) return;
    currentTrackIndex = (currentTrackIndex - 1 + currentPlaylist.length) % currentPlaylist.length;
    playTrackFromPlaylist(currentTrackIndex);
}

// Ovoz balandligini sozlash
function setVolume(value) {
    const volIcon = document.querySelector(".vol-icon");
    if (volIcon) {
        if (value == 0) volIcon.textContent = "🔇";
        else if (value < 40) volIcon.textContent = "🔈";
        else if (value < 80) volIcon.textContent = "🔉";
        else volIcon.textContent = "🔊";
    }
}

// Vaqt shkalasini surish (Seek)
function seekTrack(value) {
    const timeCurrent = document.getElementById("time-current");
    if (!timeCurrent) return;
    
    // Taxminiy 210 soniyalik trek ustida hisoblash
    let totalSeconds = 210;
    let targetSeconds = Math.floor((value / 100) * totalSeconds);
    
    let mins = Math.floor(targetSeconds / 60);
    let secs = targetSeconds % 60;
    timeCurrent.textContent = `${mins}:${secs < 10 ? '0'+secs : secs}`;
}

// Vaqt shkalasining avtomatik yurishi (Simulyatsiya)
function startProgressSimulation() {
    clearInterval(progressTimer);
    const bar = document.getElementById('progress-bar');
    const timeCurrent = document.getElementById('time-current');
    if (!bar || !timeCurrent) return;
    
    // Hozirgi vaqtni bar qiymatidan hisoblab davom ettirish
    let secondsElapsed = Math.floor((bar.value / 100) * 210);
    
    progressTimer = setInterval(() => {
        if (isPlaying) {
            secondsElapsed++;
            
            let mins = Math.floor(secondsElapsed / 60);
            let secs = secondsElapsed % 60;
            timeCurrent.textContent = `${mins}:${secs < 10 ? '0'+secs : secs}`;
            
            bar.value = (secondsElapsed / 210) * 100; 
            
            if (secondsElapsed >= 210) {
                if (isRepeat) {
                    bar.value = 0;
                    secondsElapsed = 0;
                    playTrackFromPlaylist(currentTrackIndex);
                } else {
                    playNext();
                }
            }
        }
    }, 1000);
}

// Pleerni butunlay to'xtatish va yopish
function stopPlayer() {
    isPlaying = false;
    clearInterval(progressTimer);
    
    const player = document.getElementById("bottom-player");
    if (player) player.classList.add("player-hidden");
    
    const btn = document.getElementById("btn-play");
    if (btn) btn.textContent = "▶";
    
    const bar = document.getElementById('progress-bar');
    if (bar) bar.value = 0;
    
    const timeCurrent = document.getElementById('time-current');
    if (timeCurrent) timeCurrent.textContent = "0:00";
}

// Qo'shiq matni paneli (Mavjud tugma uchun)
function toggleLyrics() {
    showToast("Qo'shiq matni yuklanmoqda...");
}
function startProgressSimulation() {
    clearInterval(progressTimer);
    const bar = document.getElementById('progress-bar');
    const timeCurrent = document.getElementById('time-current');
    const timeTotal = document.getElementById('time-total');
    if (!bar || !timeCurrent) return;
    
    progressTimer = setInterval(() => {
        if (isPlaying && ytPlayer && typeof ytPlayer.getCurrentTime === 'function') {
            const currentTime = Math.floor(ytPlayer.getCurrentTime());
            const duration = Math.floor(ytPlayer.getDuration()) || 210;
            
            // Hozirgi vaqt formati
            let cMins = Math.floor(currentTime / 60);
            let cSecs = currentTime % 60;
            timeCurrent.textContent = `${cMins}:${cSecs < 10 ? '0'+cSecs : cSecs}`;
            
            // Umumiy vaqt formati
            let dMins = Math.floor(duration / 60);
            let dSecs = duration % 60;
            if(timeTotal) timeTotal.textContent = `${dMins}:${dSecs < 10 ? '0'+dSecs : dSecs}`;
            
            // Shkalani surish
            bar.value = (currentTime / duration) * 100;
        }
    }, 1000);
}