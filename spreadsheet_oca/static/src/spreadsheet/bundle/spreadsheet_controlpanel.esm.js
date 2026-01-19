/** @odoo-module **/

import { Component } from "@odoo/owl";
import { ControlPanel } from "@web/search/control_panel/control_panel";
import { Breadcrumbs } from "@web/search/breadcrumbs/breadcrumbs";
import { _t } from "@web/core/l10n/translation";
import { ConfirmationDialog } from "@web/core/confirmation_dialog/confirmation_dialog";
import { useService } from "@web/core/utils/hooks";
import { ConfirmInputDialog } from "./save_as_dialog";

const { useState } = owl;

export class SpreadsheetName extends Component {
  setup() {
    this.state = useState({
      name: this.props.name,
    });
    this.dialog = useService("dialog");
  }
  _onNameChanged(ev) {
    if (ev.target.value) {
      this.env.saveRecord({ name: ev.target.value });
    }
    this.state.name = ev.target.value;
  }

  onClickSaveAs(){
  }
}
SpreadsheetName.template = "spreadsheet_oca.SpreadsheetName";

export class SpreadsheetControlPanel extends ControlPanel {
}
SpreadsheetControlPanel.template = "spreadsheet_oca.SpreadsheetControlPanel";
SpreadsheetControlPanel.props = {
  ...ControlPanel.props,
  record: Object,
};
SpreadsheetControlPanel.components = {
  SpreadsheetName,
  Breadcrumbs
};
