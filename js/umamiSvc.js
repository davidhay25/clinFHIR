app.service('umamiSvc', function($timeout) {

    var isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);

    function safeCall(eventName, data) {

        if (isLocal) {
            console.log('Ignoring call to umami from local')
            return;
        }


        if (window.umami) {
            window.umami.track(eventName, data);
        } else {
            // Retry briefly in case the script hasn't loaded yet
            $timeout(function() {
                if (window.umami ) {
                    window.umami.track(eventName, data);
                } else {
                    console.info("Umami not available, event skipped:", eventName);
                }
            }, 200);
        }
    }

    return { track: safeCall };
});
