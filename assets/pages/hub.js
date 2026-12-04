// The portal home asks for the PIN every time it opens, including when you come back to it.
addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });
BFP.gate('guest', { always: true }).then(function () { document.getElementById('main').hidden = false; });
