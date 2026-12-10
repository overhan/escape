/*
 * Header and footer shared by all site pages (no build step, so they are added here).
 * Pages contain <div id="site-header"></div> and <div id="site-footer"></div> and
 * set <body data-page="..."> to highlight the current menu item.
 */
(function () {
  const pages = [
    { id: 'play', href: 'index.html', title: 'Spielen' },
    { id: 'story', href: 'story.html', title: 'Die Story' },
    { id: 'demo', href: 'game/?c=demo', title: 'Beispielraum' },
    { id: 'press', href: 'presse.html', title: 'Presse' },
    { id: 'about', href: 'about.html', title: 'Über uns' }
  ]
  const current = document.body.dataset.page

  const header = document.getElementById('site-header')
  if (header) {
    const items = pages.map(p =>
      '<li class="nav-item' + (p.id === current ? ' active' : '') + '">' +
      '<a class="nav-link" href="' + p.href + '">' + p.title + '</a></li>').join('')
    header.outerHTML =
      '<header>' +
      '  <div id="logo"><a href="index.html"><img src="images/logo_yellow.png" alt="Overhan Escape"></a></div>' +
      '  <nav class="navbar navbar-expand-lg">' +
      '    <button class="navbar-toggler mr-0 ml-auto" type="button" aria-controls="navbar-nav" aria-expanded="false" aria-label="Menü">' +
      '      <span><i class="fas fa-bars"></i></span>' +
      '    </button>' +
      '    <div class="collapse navbar-collapse" id="navbar-nav"><ul class="navbar-nav">' + items + '</ul></div>' +
      '  </nav>' +
      '</header>'
    const toggler = document.querySelector('.navbar-toggler')
    toggler.addEventListener('click', () => {
      const menu = document.getElementById('navbar-nav')
      const open = menu.classList.toggle('show')
      toggler.setAttribute('aria-expanded', String(open))
    })
  }

  const footer = document.getElementById('site-footer')
  if (footer) {
    const year = new Date().getFullYear()
    footer.outerHTML =
      '<footer class="text-left"><p class="legals">' +
      '  <a href="impressum.html" class="mr-2">Impressum</a>' +
      '  <a href="datenschutz.html" class="mr-2">Datenschutzerklärung</a>' +
      '  <span class="copyright">Copyright 2021–' + year + ' Overhan Escape</span>' +
      '</p></footer>'
  }
})()
