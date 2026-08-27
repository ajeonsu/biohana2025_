/**
 * LP: ?ref= cookie, Buy → server redirect → BASE with tracking params.
 */
(function () {
  var COOKIE = "biohana_ref";
  var DAYS = 30;
  var GO_BASE = "https://admin.biohana2025.com/api/go/";

  function setCookie(name, value, days) {
    var d = new Date();
    d.setTime(d.getTime() + days * 24 * 60 * 60 * 1000);
    document.cookie =
      name +
      "=" +
      encodeURIComponent(value) +
      ";expires=" +
      d.toUTCString() +
      ";path=/;SameSite=Lax";
  }

  function getCookie(name) {
    var m = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
    return m ? decodeURIComponent(m[2]) : "";
  }

  var params = new URLSearchParams(window.location.search);
  var ref = params.get("ref");
  if (ref && /^[A-Za-z0-9_-]{2,32}$/.test(ref)) {
    ref = ref.toUpperCase();
    setCookie(COOKIE, ref, DAYS);
  }

  var code = getCookie(COOKIE);
  if (!code) return;

  document
    .querySelectorAll('a[data-purchase="true"], .cta a, a.cta-link')
    .forEach(function (a) {
      a.setAttribute("href", GO_BASE + encodeURIComponent(code));
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer");
    });
})();
