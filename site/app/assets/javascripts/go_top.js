$(document).ready(function () {
  let btn = $('#top-btn');

  $(window).scroll(function() {
    if (window.location.pathname == '/impressum' || window.location.pathname == '/datenschutzerklarung' || window.location.pathname == '/agb') {
      if ($(window).scrollTop() > 300) {
        btn.addClass('show');
      } else {
        btn.removeClass('show');
      }
    }
  });

  btn.on('click', function(e) {
    e.preventDefault();
    $('html, body').animate({scrollTop:0}, '300');
  });

});