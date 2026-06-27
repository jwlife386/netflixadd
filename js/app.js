const API_BASE = 'https://api.themoviedb.org/3';
const IMAGE_BASE = 'https://image.tmdb.org/t/p';
const ANIMATION_GENRE_ID = 16;

let movies = [];
let genreMap = {};
let featuredMovie = null;

const heroTitle = document.getElementById('hero-title');
const heroOverview = document.getElementById('hero-overview');
const heroMeta = document.getElementById('hero-meta');
const heroBackdrop = document.getElementById('hero-backdrop');
const heroInfo = document.getElementById('hero-info');
const header = document.getElementById('header');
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

function formatGenres(genreIds) {
  if (!genreIds || genreIds.length === 0) return '';
  return genreIds.map((id) => genreMap[id]).filter(Boolean).join(' · ');
}

function isAnimation(genreIds) {
  return Array.isArray(genreIds) && genreIds.includes(ANIMATION_GENRE_ID);
}

async function fetchGenres() {
  const url = `${API_BASE}/genre/movie/list?api_key=${TMDB_API_KEY}&language=ko-KR`;
  const res = await fetch(url);
  if (!res.ok) return;
  const data = await res.json();
  genreMap = Object.fromEntries(data.genres.map((g) => [g.id, g.name]));
}

async function fetchCredits(movieId) {
  const url = `${API_BASE}/movie/${movieId}/credits?api_key=${TMDB_API_KEY}&language=ko-KR`;
  const res = await fetch(url);
  if (!res.ok) return null;
  return res.json();
}

function renderMetaLine(genreIds, releaseDate, rating) {
  const genre = formatGenres(genreIds);
  const parts = [];

  if (genre) parts.push(`<span class="meta-genre">${genre}</span>`);
  if (releaseDate) parts.push(`<span>${formatDate(releaseDate)}</span>`);
  if (rating !== undefined) {
    parts.push(`<span>${renderStars(rating)} ${rating.toFixed(1)}</span>`);
  }

  return parts.join('<span class="divider">|</span>');
}

function renderCreditsHtml(credits, genreIds) {
  if (!credits) return '';

  const directors = credits.crew
    .filter((person) => person.job === 'Director')
    .map((person) => person.name);

  const cast = credits.cast.slice(0, 6).map((person) => person.name);
  const castLabel = isAnimation(genreIds) ? '성우' : '주연';
  const rows = [];

  if (directors.length) {
    rows.push(
      `<p class="modal-credit-row"><span class="credit-label">감독</span><span>${directors.join(', ')}</span></p>`
    );
  }
  if (cast.length) {
    rows.push(
      `<p class="modal-credit-row"><span class="credit-label">${castLabel}</span><span>${cast.join(', ')}</span></p>`
    );
  }

  return rows.length ? `<div class="modal-credits">${rows.join('')}</div>` : '';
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

  featuredMovie = movie;
  heroTitle.textContent = movie.title;
  heroOverview.textContent = movie.overview;
  heroMeta.innerHTML = renderMetaLine(movie.genre_ids, movie.release_date, movie.vote_average);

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
    '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450" viewBox="0 0 300 450"><rect fill="#2f2f2f" width="300" height="450"/><text x="150" y="225" text-anchor="middle" fill="#808080" font-family="sans-serif" font-size="14">No Image</text></svg>'
  );

  const genre = formatGenres(movie.genre_ids);

  card.innerHTML = `
    <div class="movie-poster">
      <img src="${imgSrc}" alt="${movie.title}" loading="lazy">
      <div class="movie-overlay">
        <span class="view-detail">상세 정보</span>
      </div>
    </div>
    <div class="movie-info">
      <h3>${movie.title}</h3>
      <p class="movie-meta">
        ${genre ? `<span class="movie-genre">${genre}</span>` : ''}
        <span class="movie-date">${formatDate(movie.release_date)}</span>
      </p>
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

async function openModal(movie) {
  const poster = posterUrl(movie.poster_path, 'w780');
  const backdrop = posterUrl(movie.backdrop_path, 'original');

  modalBody.innerHTML = `
    ${backdrop ? `<div class="modal-backdrop" style="background-image: url(${backdrop})"></div>` : ''}
    <div class="modal-inner">
      ${poster ? `<img class="modal-poster" src="${poster}" alt="${movie.title}">` : ''}
      <div class="modal-details">
        <p class="modal-label">NOW PLAYING</p>
        <h2>${movie.title}</h2>
        <div class="modal-meta">
          ${renderMetaLine(movie.genre_ids, movie.release_date, movie.vote_average)}
        </div>
        <p class="modal-overview">${movie.overview}</p>
        <div class="modal-credits" id="modal-credits">
          <p class="credits-loading">출연 정보 불러오는 중…</p>
        </div>
      </div>
    </div>
  `;

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';

  const creditsEl = document.getElementById('modal-credits');
  const credits = await fetchCredits(movie.id);

  if (!creditsEl || !modal.classList.contains('open')) return;

  creditsEl.innerHTML = renderCreditsHtml(credits, movie.genre_ids) || '';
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
heroInfo.addEventListener('click', () => {
  if (featuredMovie) openModal(featuredMovie);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
});
window.addEventListener('scroll', () => {
  header.classList.toggle('scrolled', window.scrollY > 50);
});

async function init() {
  try {
    await fetchGenres();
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
