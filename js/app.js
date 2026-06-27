const API_BASE = 'https://api.themoviedb.org/3';
const IMAGE_BASE = 'https://image.tmdb.org/t/p';

let movies = [];

const heroTitle = document.getElementById('hero-title');
const heroOverview = document.getElementById('hero-overview');
const heroMeta = document.getElementById('hero-meta');
const heroBackdrop = document.getElementById('hero-backdrop');
const moviesGrid = document.getElementById('movies-grid');
const modal = document.getElementById('modal');
const modalBody = document.getElementById('modal-body');
const modalOverlay = document.getElementById('modal-overlay');
const modalClose = document.getElementById('modal-close');

function posterUrl(path, size = 'w500') {
  return path ? `${IMAGE_BASE}/${size}${path}` : null;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-');
  return `${year}.${month}.${day}`;
}

function renderStars(rating) {
  const filled = Math.round(rating / 2);
  return '★'.repeat(filled) + '☆'.repeat(5 - filled);
}

const TITLE_OVERRIDES = {
  1154538: '너버나 더밴드',
};

function applyTitleOverrides(list) {
  return list.map((movie) =>
    TITLE_OVERRIDES[movie.id] ? { ...movie, title: TITLE_OVERRIDES[movie.id] } : movie
  );
}

function hasKoreanTitle(movie) {
  if (movie.original_language === 'ko') return true;
  return /[\uAC00-\uD7A3]/.test(movie.title);
}

function hasOverview(movie) {
  return typeof movie.overview === 'string' && movie.overview.trim().length > 0;
}

function filterMovies(list) {
  return list.filter((movie) => hasKoreanTitle(movie) && hasOverview(movie));
}

async function fetchMovies() {
  if (!TMDB_API_KEY || TMDB_API_KEY === 'YOUR_API_KEY_HERE') {
    throw new Error('API_KEY_MISSING');
  }

  const url = `${API_BASE}/movie/now_playing?api_key=${TMDB_API_KEY}&language=ko-KR&region=KR&page=1`;
  const res = await fetch(url);

  if (!res.ok) {
    throw new Error(`API_ERROR_${res.status}`);
  }

  const data = await res.json();
  return applyTitleOverrides(filterMovies(data.results || []));
}

function setHero(movie) {
  if (!movie) return;

  heroTitle.textContent = movie.title;
  heroOverview.textContent = movie.overview;
  heroMeta.innerHTML = `
    <span>${formatDate(movie.release_date)}</span>
    <span class="divider">|</span>
    <span>${renderStars(movie.vote_average)} ${movie.vote_average.toFixed(1)}</span>
  `;

  if (movie.backdrop_path) {
    heroBackdrop.style.backgroundImage = `url(${posterUrl(movie.backdrop_path, 'original')})`;
  }
}

function createMovieCard(movie, index) {
  const card = document.createElement('article');
  card.className = 'movie-card';
  card.style.animationDelay = `${index * 0.05}s`;

  const poster = posterUrl(movie.poster_path);
  const imgSrc = poster || 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450" viewBox="0 0 300 450"><rect fill="#f5f5f5" width="300" height="450"/><text x="150" y="225" text-anchor="middle" fill="#ccc" font-family="sans-serif" font-size="14">No Image</text></svg>'
  );

  card.innerHTML = `
    <div class="movie-poster">
      <img src="${imgSrc}" alt="${movie.title}" loading="lazy">
      <div class="movie-overlay">
        <span class="view-detail">View Detail</span>
      </div>
    </div>
    <div class="movie-info">
      <h3>${movie.title}</h3>
      <p class="movie-date">${formatDate(movie.release_date)}</p>
      <p class="movie-rating">${movie.vote_average.toFixed(1)}</p>
    </div>
  `;

  card.addEventListener('click', () => openModal(movie));
  card.addEventListener('mouseenter', () => setHero(movie));

  return card;
}

function renderMovies(list) {
  moviesGrid.innerHTML = '';
  list.forEach((movie, i) => {
    moviesGrid.appendChild(createMovieCard(movie, i));
  });
}

function openModal(movie) {
  const poster = posterUrl(movie.poster_path, 'w780');
  const backdrop = posterUrl(movie.backdrop_path, 'original');

  modalBody.innerHTML = `
    ${backdrop ? `<div class="modal-backdrop" style="background-image: url(${backdrop})"></div>` : ''}
    <div class="modal-inner">
      ${poster ? `<img class="modal-poster" src="${poster}" alt="${movie.title}">` : ''}
      <div class="modal-details">
        <p class="modal-label">Now Playing</p>
        <h2>${movie.title}</h2>
        <div class="modal-meta">
          <span>${formatDate(movie.release_date)}</span>
          <span class="divider">|</span>
          <span>${renderStars(movie.vote_average)} ${movie.vote_average.toFixed(1)}</span>
        </div>
        <p class="modal-overview">${movie.overview}</p>
      </div>
    </div>
  `;

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

function showError(message) {
  moviesGrid.innerHTML = `
    <div class="error-state">
      <p class="error-title">Unable to load films</p>
      <p class="error-message">${message}</p>
    </div>
  `;
  heroTitle.textContent = '—';
  heroOverview.textContent = '';
  heroMeta.innerHTML = '';
}

modalOverlay.addEventListener('click', closeModal);
modalClose.addEventListener('click', closeModal);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
});

async function init() {
  try {
    movies = await fetchMovies();

    if (movies.length === 0) {
      showError('한글 제목과 줄거리가 모두 있는 상영 중인 영화가 없습니다.');
      return;
    }

    setHero(movies[0]);
    renderMovies(movies);
  } catch (err) {
    if (err.message === 'API_KEY_MISSING') {
      showError('js/config.js 파일에 TMDB API 키를 입력해 주세요.');
    } else {
      showError('영화 데이터를 불러오지 못했습니다. API 키를 확인해 주세요.');
    }
  }
}

init();
