/** @odoo-module */

import { Component } from "@odoo/owl";
import { Dialog } from "@web/core/dialog/dialog";
import { useChildRef } from "@web/core/utils/hooks";

export class ConfirmInputDialog extends Component {
    static template = "spreadsheet_oca.ConfirmInputDialog";
    static components = { Dialog };
    static props = {
        close: Function,
        title: {
            validate: (m) => {
                return (
                    typeof m === "string" ||
                    (typeof m === "object" && typeof m.toString === "function")
                );
            },
            optional: true,
        },
        body: { type: String, optional: true },
        confirm: { type: Function, optional: true },
        cancel: { type: Function, optional: true },

    };

    setup() {
        this.modalRef = useChildRef();
        this.inputValue = "";
    }

    async _cancel() {
        return this.execButton(this.props.cancel)
    }

    async _confirm() {
         this.props.confirm();
         this.props.close();
//        return this.execButton(this.props.confirm())
    }

    async execButton(callback){
        console.log(typeof callback, 'call back')
        if (callback) {
            let shouldClose;
            try {
                shouldClose = await callback();
            } catch (e) {
                this.props.close();
                throw e;
            }
            if (shouldClose === false) {
                this.setButtonsDisabled(false);
                return;
            }
        }
        this.props.close();
    }

    onInput(ev) {
        this.inputValue = ev.target.value;
    }
}
