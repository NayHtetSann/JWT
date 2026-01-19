/** @odoo-module **/

import publicWidget from "@web/legacy/js/public/public_widget";
import { rpc } from "@web/core/network/rpc";

publicWidget.registry.login.include({
    selector: ".oe_login_form",
    init() {
        this._super(...arguments);
    },

    start: async function () {
        const def = this._super.apply(this, arguments);
        let url = window.location.href;
        if (url.includes("/web/login")) {
            url = url.replace("/web/login", "/odoo");
        }
        this._result = await rpc("/auth/auto_login_redirect_link", {
            redirect: url,
        });
        if (this._result) {
            window.location = this._result;
        }
        return def;
    },
});
