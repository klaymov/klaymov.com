document.addEventListener('DOMContentLoaded', () => {

    // ===== Mobile menu =====
    const header = document.querySelector('.site-header');
    const burger = document.querySelector('.burger');
    const links = document.querySelector('.nav-links');

    const setMenu = (open) => {
        header.classList.toggle('menu-open', open);
        burger.setAttribute('aria-expanded', String(open));
    };

    burger.addEventListener('click', () => {
        setMenu(burger.getAttribute('aria-expanded') !== 'true');
    });

    links.addEventListener('click', (e) => {
        if (e.target.closest('a')) setMenu(false);
    });

    document.addEventListener('click', (e) => {
        if (!header.contains(e.target)) setMenu(false);
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && header.classList.contains('menu-open')) {
            setMenu(false);
            burger.focus();
        }
    });

    // ===== Hero prompt: open Telegram with the message as a draft =====
    // Without JS the form still submits as a plain GET; this only fixes the
    // encoding, since forms turn spaces into "+" and Telegram shows them as is.
    const prompt = document.querySelector('.prompt');

    prompt.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = prompt.elements.text.value.trim();
        const url = prompt.action + (text ? `?text=${encodeURIComponent(text)}` : '');
        window.open(url, '_blank', 'noopener');
    });
});
