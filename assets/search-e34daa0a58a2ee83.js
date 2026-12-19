(() => {
    const root = document.body.dataset.root;
    const menu = document.querySelector('#menu-toggle');
    menu.addEventListener('click', () => {
        const opened = menu.getAttribute('aria-expanded') !== 'true';
        menu.setAttribute('aria-expanded', String(opened));
        document.querySelector('#mobile-menu').hidden = !opened;
    });
    let saved;
    try {
        saved = new Set(JSON.parse(localStorage.getItem('kb-saved') || '[]'));
    } catch {
        saved = new Set();
    }
    function update(scope = document) {
        scope
            .querySelectorAll('[data-save]')
            .forEach((button) => button.setAttribute('aria-pressed', String(saved.has(button.dataset.save))));
        scope.querySelectorAll('[data-date], [data-posted]').forEach((node) => {
            const date = new Date(node.dateTime);
            const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
            const hours = Math.floor(minutes / 60);
            const days = Math.floor(hours / 24);
            const formatted = new Intl.DateTimeFormat('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
            }).format(date);
            node.textContent = node.hasAttribute('data-posted')
                ? formatted
                : minutes < 1
                  ? 'just now'
                  : minutes < 60
                    ? `${minutes}m ago`
                    : hours < 24
                      ? `${hours}h ago`
                      : days < 7
                        ? `${days}d ago`
                        : formatted;
        });
        scope.querySelectorAll('[data-amount]').forEach((node) => {
            const price = Number(node.dataset.price);
            const currency = node.dataset.currency || 'ETB';
            node.textContent =
                price <= 0
                    ? '---'
                    : currency === 'ETB'
                      ? `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(price)} birr`
                      : `${price} ${currency}`;
        });
    }
    document.addEventListener('click', (event) => {
        const button = event.target.closest('[data-save]');
        if (!button) return;
        const id = button.dataset.save;
        if (saved.has(id)) saved.delete(id);
        else saved.add(id);
        try {
            localStorage.setItem('kb-saved', JSON.stringify([...saved]));
        } catch {
            /* Session-only favorites when storage is unavailable. */
        }
        update();
    });
    update();
    document.querySelectorAll('[data-gallery]').forEach((gallery) => {
        const track = gallery.querySelector('.detail-gallery');
        const photos = [...track.children];
        if (photos.length < 2) return;
        const previous = gallery.querySelector('[data-gallery-prev]');
        const next = gallery.querySelector('[data-gallery-next]');
        const play = gallery.querySelector('[data-gallery-play]');
        const status = gallery.querySelector('[data-gallery-status]');
        const thumbnails = [...gallery.querySelectorAll('[data-gallery-index]')];
        let index = 0;
        let timer;
        const pause = () => {
            clearInterval(timer);
            timer = undefined;
            if (play) {
                play.textContent = 'Play slideshow';
                play.setAttribute('aria-pressed', 'false');
            }
            status.setAttribute('aria-live', 'polite');
        };
        play?.addEventListener('click', () => {
            if (timer) return pause();
            play.textContent = 'Pause slideshow';
            play.setAttribute('aria-pressed', 'true');
            status.setAttribute('aria-live', 'off');
            timer = setInterval(() => show((index + 1) % photos.length), 4000);
        });
        gallery.addEventListener('pointerdown', (event) => {
            if (!event.target.closest('[data-gallery-play]')) pause();
        });
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) pause();
        });
        window.addEventListener('pagehide', pause);
        const show = (value) => {
            const target = Math.max(0, Math.min(photos.length - 1, value));
            track.scrollTo({ left: target * track.clientWidth, behavior: 'instant' });
            sync();
        };
        const sync = () => {
            index = Math.round(track.scrollLeft / track.clientWidth);
            previous.disabled = index === 0;
            next.disabled = index === photos.length - 1;
            gallery.querySelector('[data-gallery-status]').textContent = `${index + 1} / ${photos.length}`;
            thumbnails.forEach((button, n) => button.setAttribute('aria-pressed', String(n === index)));
        };
        const navigate = (value) => {
            pause();
            show(value);
        };
        previous.addEventListener('click', () => navigate(index - 1));
        next.addEventListener('click', () => navigate(index + 1));
        thumbnails.forEach((button, n) => button.addEventListener('click', () => navigate(n)));
        track.addEventListener('scroll', sync, { passive: true });
        track.addEventListener('keydown', (event) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            pause();
            show(
                event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? photos.length - 1
                      : index + (event.key === 'ArrowRight' ? 1 : -1),
            );
        });
        new ResizeObserver(() => show(index)).observe(track);
        gallery.querySelector('.gallery-controls').hidden = false;
        gallery.querySelector('.gallery-thumbnails').hidden = false;
        sync();
    });
    const storeQuery = document.querySelector('#store-query');
    storeQuery?.addEventListener('input', () => {
        const query = storeQuery.value.trim().toLocaleLowerCase();
        let found = 0;
        document.querySelectorAll('[data-store-name]').forEach((store) => {
            store.hidden = !store.dataset.storeName.toLocaleLowerCase().includes(query);
            if (!store.hidden) found++;
        });
        document.querySelector('#store-count').textContent = `${found} stores found`;
    });
    const section = document.querySelector('.listings');
    if (!section) return;
    const grid = document.querySelector('#jobs');
    const input = document.querySelector('#query');
    const count = document.querySelector('#result-count');
    const sort = document.querySelector('#sort');
    const initial = grid.innerHTML;
    const initialCount = count.textContent;
    let data;
    let revision = 0;
    function card(job) {
        const node = document.querySelector('#job-card-template').content.firstElementChild.cloneNode(true);
        node.dataset.jobId = job.id;
        node.querySelector('[data-job-link]').href = `${root}listings/${encodeURIComponent(job.id)}/`;
        for (const field of ['title', 'category', 'location', 'description', 'company'])
            node.querySelector(`[data-${field}]`).textContent = job[field] || '';
        node.querySelector('[data-company]').hidden = !job.company;
        node.querySelector('[data-date]').dateTime = job.created_at;
        node.querySelector('[data-save]').dataset.save = job.id;
        const amount = node.querySelector('[data-amount]');
        amount.dataset.price = job.price;
        amount.dataset.currency = job.currency;
        const image = node.querySelector('[data-job-image]');
        const source = job.images[0]?.url || job.company_logo;
        image.className = `h-full w-full ${job.images.length ? 'object-cover' : 'object-contain p-4'} transition-transform duration-300 group-hover:scale-105`;
        image.hidden = !source;
        node.querySelector('[data-placeholder]').hidden = Boolean(source);
        node.querySelector('[data-initials]').textContent = job.company_initials;
        node.querySelector('[data-initials]').hidden = !job.company_initials;
        node.querySelector('[data-briefcase]').hidden = Boolean(job.company_initials);
        if (source) {
            image.src = root + source;
            image.alt = job.images[0]?.alt_text || job.title;
        } else image.removeAttribute('src');
        update(node);
        return node;
    }
    async function search() {
        const current = ++revision;
        const query = input.value.trim().toLocaleLowerCase();
        document.querySelector('#empty').hidden = true;
        if (!query && sort.value === sort.options[0].value) {
            grid.innerHTML = initial;
            count.textContent = initialCount;
            document.querySelector('#pagination').hidden = false;
            update(grid);
            return;
        }
        count.textContent = 'Searching listings…';
        try {
            if (!data) {
                const response = await fetch(`${root}search-index.json`);
                if (!response.ok) throw new Error('Search unavailable');
                data = await response.json();
            }
            if (current !== revision) return;
            const terms = query.split(/\s+/);
            const matches = data.filter(
                (job) =>
                    (!section.dataset.category ||
                        (section.dataset.categorySlugs || section.dataset.category)
                            .split(',')
                            .includes(job.category_slug)) &&
                    terms.every((term) =>
                        `${job.title} ${job.category} ${job.location} ${job.description}`
                            .toLocaleLowerCase()
                            .includes(term),
                    ),
            );
            if (sort.value === 'newest') matches.sort((a, b) => b.created_at.localeCompare(a.created_at));
            if (sort.value === 'oldest') matches.sort((a, b) => a.created_at.localeCompare(b.created_at));
            if (sort.value === 'price_asc') matches.sort((a, b) => a.price - b.price);
            if (sort.value === 'price_desc') matches.sort((a, b) => b.price - a.price);
            grid.replaceChildren(...matches.map(card));
            count.textContent = `${matches.length} items found`;
            document.querySelector('#empty').hidden = matches.length !== 0;
            document.querySelector('#pagination').hidden = true;
        } catch {
            if (current === revision) count.textContent = 'Search could not load. Use the page and category links.';
        }
    }
    function setView(view) {
        grid.dataset.listingView = view;
        document.querySelectorAll('[data-view]').forEach((button) => {
            const active = button.dataset.view === view;
            button.setAttribute('aria-pressed', String(active));
            button.className = `p-2 ${active ? 'bg-primary text-white' : 'bg-surface text-gray-600'}`;
        });
    }
    document
        .querySelectorAll('[data-view]')
        .forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));
    if (new URLSearchParams(location.search).get('view') === 'list') setView('list');
    document.querySelector('#search-form').addEventListener('submit', (event) => {
        event.preventDefault();
        void search();
    });
    sort.addEventListener('change', () => {
        void search();
    });
    let debounce;
    input.addEventListener('input', () => {
        clearTimeout(debounce);
        debounce = setTimeout(search, 200);
    });
})();
