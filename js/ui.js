

const gesturesList = [
    { image: 'raise-hand.png', name: 'Raise Hand', desc: "Student wants to ask a question." }, 
    { image: 'thank-you.png', name: 'Thank You', desc: "Student expresses gratitude." },
    { image: 'understand.png', name: 'Understand', desc: "Student understands the explanation." }, 
    { image: 'dont-understand.png', name: 'Don\'t Understand', desc: "Student needs another explanation." },
    { image: 'repeat-please.png', name: 'Repeat Please', desc: "Teacher should repeat the explanation." }, 
    { image: 'speak-slower.png', name: 'Speak Slower', desc: "Teacher should slow down speaking." },
    { image: 'bathroom.png', name: 'Bathroom', desc: "Student requests permission to go to the restroom." }, 
    { image: 'yes.png', name: 'Yes', desc: "Affirmative response." },
    { image: 'no.png', name: 'No', desc: "Negative response." }, 
    { image: 'present.png', name: 'Present', desc: "Student is present for attendance." },
    { image: 'page-number.png', name: 'Page Number', desc: "Student asks for the current page number." }, 
    { image: 'borrow-pencil.png', name: 'Borrow Pencil', desc: "Student needs to borrow writing materials." },
    { image: 'need-help.png', name: 'Need Help', desc: "Student needs assistance." }, 
    { image: 'finished.png', name: 'Finished', desc: "Student has completed the assigned task." },
    { image: 'not-feeling-well.png', name: 'Not Feeling Well', desc: "Student is feeling unwell and needs attention." }
];

function initUI() {
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }

    
    const htmlElement = document.documentElement;
    const themeToggles = [document.getElementById('theme-toggle'), document.getElementById('mobile-theme-toggle')];
    const sunIcons = [document.getElementById('theme-icon-sun'), document.getElementById('mobile-theme-icon-sun')];
    const moonIcons = [document.getElementById('theme-icon-moon'), document.getElementById('mobile-theme-icon-moon')];

    if (localStorage.getItem('theme') === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
        htmlElement.classList.add('dark');
        updateThemeIcons(true);
    }

    themeToggles.forEach(btn => {
        btn?.addEventListener('click', () => {
            const isDark = htmlElement.classList.toggle('dark');
            localStorage.setItem('theme', isDark ? 'dark' : 'light');
            updateThemeIcons(isDark);
        });
    });

    function updateThemeIcons(isDark) {
        if (isDark) {
            sunIcons.forEach(icon => icon?.classList.remove('hidden'));
            moonIcons.forEach(icon => icon?.classList.add('hidden'));
        } else {
            sunIcons.forEach(icon => icon?.classList.add('hidden'));
            moonIcons.forEach(icon => icon?.classList.remove('hidden'));
        }
    }

    
    window.addEventListener('hashchange', handleRouting);
    window.addEventListener('load', handleRouting);
    handleRouting();

    if (typeof updateNavbarLinks === 'function') {
        updateNavbarLinks();
    }

    
    const gesturesGrid = document.getElementById('gestures-grid');
    if (gesturesGrid && gesturesGrid.children.length === 0) {
        gesturesList.forEach(g => {
            const card = document.createElement('div');
            card.className = 'premium-card bg-bgBase dark:bg-darkBase rounded-2xl p-3 border border-gray-100 dark:border-darkBorder flex flex-col items-center text-center transition-colors duration-300';
            card.innerHTML = `
                <div class="w-full h-[140px] mb-3 bg-white dark:bg-darkSurface rounded-xl shadow-sm border border-gray-100 dark:border-darkBorder flex items-center justify-center p-2 relative overflow-hidden">
                    <img src="assets/gestures/${g.image}" alt="${g.name} Gesture" class="w-full h-full object-contain hover:scale-105 transition-transform duration-300" onerror="this.onerror=null; this.src='assets/images/gestures/${g.image}';">
                </div>
                <h4 class="font-bold text-gray-900 dark:text-white text-sm mb-2">${g.name}</h4>
                <span class="text-[10px] font-bold uppercase tracking-wider bg-green-100 dark:bg-green-900/50 text-accent dark:text-green-400 px-2 py-1 rounded-md mt-auto border border-green-200 dark:border-green-800">Supported</span>
            `;
            gesturesGrid.appendChild(card);
        });
    }

    
    const interactiveGuide = document.getElementById('interactive-gesture-guide');
    if (interactiveGuide && interactiveGuide.children.length === 0) {
        gesturesList.forEach(g => {
            const safeName = g.name.replace(/\s+/g, '-').replace(/'/g, '');
            const card = document.createElement('div');
            card.id = `guide-card-${safeName}`;
            card.className = 'group relative p-3 rounded-2xl border border-gray-100 dark:border-darkBorder bg-bgBase dark:bg-darkBase transition-all duration-300 hover:scale-105 hover:shadow-lg hover:shadow-primary/30 hover:border-primary/50 cursor-pointer overflow-hidden flex flex-col items-center text-center';
            card.innerHTML = `
                <div id="badge-${safeName}" class="absolute top-2 right-2 bg-accent text-white text-[9px] font-bold px-2 py-0.5 rounded-full opacity-0 transition-opacity duration-300 shadow-sm flex items-center gap-1 z-20">
                    <span class="w-1.5 h-1.5 bg-white rounded-full animate-pulse"></span> Detected
                </div>
                <div class="w-full h-[180px] mb-3 bg-white dark:bg-darkSurface rounded-xl shadow-sm border border-gray-100 dark:border-darkBorder p-2 transition-shadow duration-300 flex items-center justify-center relative overflow-hidden">
                    <img src="assets/gestures/${g.image}" alt="${g.name} Gesture" class="w-full h-full object-contain group-hover:scale-110 transition-transform duration-300" onerror="this.onerror=null; this.src='assets/images/gestures/${g.image}';">
                </div>
                <h4 class="font-bold text-gray-900 dark:text-white text-sm mb-1">${g.name}</h4>
                <p class="text-[11px] text-gray-500 dark:text-gray-400 leading-snug">${g.desc}</p>
            `;
            interactiveGuide.appendChild(card);
        });
    }

    // Mobile Menu Toggle
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    const mobileLinks = document.querySelectorAll('.mobile-link');
    mobileMenuBtn?.addEventListener('click', () => mobileMenu.classList.toggle('hidden'));
    mobileLinks.forEach(link => link.addEventListener('click', () => mobileMenu.classList.add('hidden')));

    // Ripple Buttons
    document.querySelectorAll('.ripple-btn').forEach(btn => btn.addEventListener('click', createRipple));

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

function handleRouting() {
    const hash = window.location.hash;
    const viewLanding = document.getElementById('view-landing');
    const viewDemo = document.getElementById('view-demo');

    if (!viewLanding || !viewDemo) return;

    if (hash === '#demo') {
        viewLanding.classList.add('hidden');
        viewDemo.classList.remove('hidden');
        window.scrollTo(0, 0);
    } else {
        viewLanding.classList.remove('hidden');
        viewDemo.classList.add('hidden');
        setTimeout(() => {
            if (hash && hash !== '#home') {
                const target = document.querySelector(hash);
                if (target) {
                    const headerOffset = 80;
                    const elementPosition = target.getBoundingClientRect().top;
                    const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
                    window.scrollTo({ top: offsetPosition, behavior: "smooth" });
                }
            } else {
                window.scrollTo(0, 0);
            }
        }, 50);
    }

    if (typeof updateNavbarLinks === 'function') {
        updateNavbarLinks();
    }
}

function createRipple(event) {
    const button = event.currentTarget;
    const circle = document.createElement("span");
    const diameter = Math.max(button.clientWidth, button.clientHeight);
    const radius = diameter / 2;
    const rect = button.getBoundingClientRect();
    
    circle.style.width = circle.style.height = `${diameter}px`;
    circle.style.left = `${event.clientX - rect.left - radius}px`;
    circle.style.top = `${event.clientY - rect.top - radius}px`;
    circle.classList.add("ripple");
    const ripple = button.getElementsByClassName("ripple")[0];
    if (ripple) ripple.remove();
    button.appendChild(circle);
}
