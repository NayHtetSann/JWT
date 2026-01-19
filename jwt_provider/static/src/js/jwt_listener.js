odoo.define('jwt_provider.realtime_listener', function (require) {
    "use strict";

    const core = require('web.core');
    const WebClient = require('web.WebClient');

    WebClient.include({

        //----------------------------------------------------------------------
        // Public
        //----------------------------------------------------------------------

        /**
         * Detects the presence of assets in DOM's HEAD
         *
         * @override
         */
        async start() {
            this.call('bus_service', 'onNotification', this, this._onNotification);
            this.call('bus_service', 'addChannel', 'jwt_listener');
            await this._super(...arguments);
        },
        /**
         * Reacts to bus's notification
         *
         * @private
         * @param {Array} notifications: list of received notifications
         */
        _onNotification(notifications) {
            for (const notif of notifications) {
                console.log(notif[0], 'notification')
                if (notif[0] === 'jwt_listener') {
                    window.location.reload();

                }
            }
        }
    });
});
