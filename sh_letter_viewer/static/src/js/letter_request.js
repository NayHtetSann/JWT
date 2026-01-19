odoo.define('sh_letter_viewer.CustomListButton', function (require) {
    "use strict";

    const ListController = require('web.ListController');
    var rpc = require('web.rpc');
    var core = require('web.core');
    var _t = core._t;

    var selectedPartnerId = null;
    function getViewTypeFromUrl() {
        const hash = window.location.hash; // e.g. "#action=123&model=res.partner&view_type=kanban"
        const params = new URLSearchParams(hash.replace('#', ''));
        return params.get('view_type'); // returns 'form', 'kanban', 'tree', etc.
    }

    function getActiveIdFromUrl() {
        const url = window.location.hash; // part after #
        const params = new URLSearchParams(url.replace('#', '?'));
        return params.get('active_id');
    }

    $(document).on('click', '.o_kanban_record', function (e) {
        e.stopPropagation(); // Prevent the default behavior of opening the record

        // Mark this Kanban record as selected
        var $kanbanRecord = $(this);
        $kanbanRecord.toggleClass('selected'); // Toggle the 'selected' class
        // Change the background color of the selected Kanban record
        $kanbanRecord.css('background-color', '#D3D3D3');  // Change color on click (you can set any color you want)

        // If you want to reset the color of other records when one is selected:
        $('.o_kanban_record').not($kanbanRecord).css('background-color', '');  // Reset background for others

        // Retrieve the partner ID from the data attribute
        var partnerId = $kanbanRecord.data('partner-id');

        // Log to check if partner ID is being fetched correctly
        console.log('Clicked Kanban record:', $kanbanRecord);
        console.log('Partner ID:', partnerId);

        if (partnerId) {
            selectedPartnerId = partnerId;
            var urlParams = new URLSearchParams(window.location.search);
            var activeId = urlParams.get('id');
            console.log('Selected Partner ID:', selectedPartnerId, window.location.href.split('id='));
            const view_type = getViewTypeFromUrl()
            let method = 'action_select_partner';
            let context = {
                        'selected_partner_id': selectedPartnerId,  // Pass the selected partner ID to Python
                        'active_id': window.location.href.split('id=')[1],  // Pass the active letter ID
                    }
            if(view_type === 'list') {
                return rpc.query({
                    route: '/session/set_partner',
                    params: { partner_id: selectedPartnerId },
                }).then(function (result) {
                    console.log('Partner saved in session:', result);
                });
            }else{
                rpc.query({
                    model: 'partner.selection.wizard',  // Model for the current record
                    method: 'action_select_partner',  // Python method to update the partner ID
                    args: [selectedPartnerId],  // Pass the selected partner ID as argument
                    context: {
                        'selected_partner_id': selectedPartnerId,  // Pass the selected partner ID to Python
                        'active_id': getActiveIdFromUrl() || window.location.href.split('id=')[1],  // Pass the active letter ID
                    },
                })
                .then(function(result) {
                    console.log('Partner ID updated successfully:', result);
                    $('input[name="sh_partner_id"]').val(result.partner_id);
                    $('span[name="sh_partner_id"]').text(result.partner_name);
                })
                .catch(function(error) {
                    console.error('Error updating partner ID:', error);
                });
            }

        } else {
            console.log('Partner ID is undefined or missing!');
        }

        // Optionally, you can add logic to change the UI or update internal state here.
        // For example, you can change the background color or add a selected label to indicate selection.
    });

    ListController.include({
        renderButtons: function ($node) {
            this._super.apply(this, arguments);
            const self = this;

            // Only target your custom list view
            if (this.modelName === "sh.letter" && this.$buttons) {
                var data = this.model.get(this.handle);
                if (data.context.default_is_template === true) {
                    // Hide create from template
                    this.$buttons.find(".create_letter_request_from_template").hide();
                } else {
                    // Hide create button
                    // this.$buttons.find(".o-kanban-button-new").hide();
                    this.$buttons.find(".o_list_button_add").hide();
                    // this.$buttons.find(".o_form_button_create").hide();
                }
                this.$buttons
                    .find(".create_letter_request_from_template")
                    .on("click", async function () {
                        const is_general = data.context.default_is_general ? data.context.default_is_general : false;
                        const record = await self._rpc({
                            model: 'sh.letter',
                            method: 'create',
                            args: [{lang: 'arabic', 'is_general': is_general}]
                        });
                       const action_report = await self._rpc({
                            model: 'sh.letter',
                            method: 'view_letter_form',
                            args: [[record]]
                        });
                       return self.do_action(action_report);
                        return self.do_action(action);
                    });
            }
        },
    });
});
