odoo.define('sh_letter_viewer.list_redirect', function (require) {
    "use strict";

    const ListRenderer = require('web.ListRenderer');
    const ListView = require('web.ListView');
    const viewRegistry = require('web.view_registry');

    const LetterListRenderer = ListRenderer.extend({
        _onRowClicked: async function (ev) {
            event.stopPropagation();
            const record = this._getRecord($(ev.currentTarget).data('id'))
            if(!record) return;
            const active_id = record.data.id;
            const action = await this._rpc({
                model: 'sh.letter',
                method: 'view_letter_form',
                args: [[active_id]],
            });
            return this.do_action(action);
        },
    });

    const LetterListView = ListView.extend({
        config: Object.assign({}, ListView.prototype.config, {
            Renderer: LetterListRenderer,
        }),
    });

    viewRegistry.add('letter_list_redirect', LetterListView);
});
