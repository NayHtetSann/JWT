/** @odoo-module **/

import { addSpreadsheetActionLazyLoader } from "@spreadsheet/assets_backend/spreadsheet_action_loader";

addSpreadsheetActionLazyLoader("action_spreadsheet_oca");

const loadSpreadsheetActionOca = async (env, context) => {
  return {
    ...context,
    target: "current",
    tag: "action_spreadsheet_oca",
    type: "ir.actions.client",
  };
};