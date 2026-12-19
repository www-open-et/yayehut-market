(() => {
    const input = document.querySelector('#article-search');
    if (!input) return;
    const cards = [...document.querySelectorAll('[data-article-card]')];
    input.addEventListener('input', () => {
        const query = input.value.trim().toLocaleLowerCase();
        let count = 0;
        for (const card of cards) {
            card.hidden = !card.textContent.toLocaleLowerCase().includes(query);
            if (!card.hidden) count++;
        }
        document.querySelector('#article-count').textContent = `${count} articles`;
        document.querySelector('#article-empty').hidden = count !== 0;
    });
})();
