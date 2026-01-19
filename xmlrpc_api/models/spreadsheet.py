import logging
from odoo import models, fields
from odoo.exceptions import AccessError
import base64
import zipfile
from io import BytesIO

_logger = logging.getLogger(__name__)


class SpreadsheetSpreadsheet(models.Model):
    _inherit = 'spreadsheet.spreadsheet'

    def test_spreadsheet(self, vals):
        model = self.env['ir.model'].sudo().browse(369)
        fields = self.env['spreadsheet.spreadsheet'].sudo().get_fields()
        action = self.env["ir.actions.act_window"]._for_xml_id('spreadsheet_oca.spreadsheet_spreadsheet_act_window')
        print('field', action)
        return {'id': 5,
                'message': 'success'}

    def add_sheet(self, vals):
        spreadsheet_id = vals.get('spreadsheet_id')
        fields = self.env['spreadsheet.spreadsheet'].fields_get(
            attributes=[
                'type', 'string', 'required', 'relation_field', 'default_export_compatible',
                'relation', 'definition_record', 'definition_record_field',
            ],
        )
        import_data = {'mode': 'list',
                       'metaData': {'model': 'spreadsheet.spreadsheet',
                                    'domain': [],
                                    'orderBy': [],
                                    'context': {},
                                    'columns': [{'name': 'name', 'type': 'char'}],
                                    'fields': fields,
                                    'name': 'Spreadsheets'}}
        vals = {'datasource_name': 'Spreadsheets',
                'mode_id': self.env['spreadsheet.spreadsheet.import.mode'].sudo()._get_mode('add_sheet'),
                'spreadsheet_id': vals.get('spreadsheet_id'),
                'import_data': import_data,
                'dynamic': True,
                'number_of_rows': 2}
        try:
            record = self.env['spreadsheet.spreadsheet.import'].sudo().create(vals)
            record._insert_pivot_add(new_sheet=True)
            action = \
                self.env["ir.actions.act_window"]._for_xml_id('spreadsheet_oca.spreadsheet_spreadsheet_act_window')[
                    'id']
            return {'message': 'success',
                    'path': f'/odoo/action-{action}/{record.id}/action_spreadsheet_oca?spreadsheet_id={spreadsheet_id}'}
        except AccessError as e:
            _logger.info(e)
            pass

    def new_spreadsheet(self, vals):
        spreadsheets = self.env["spreadsheet.spreadsheet"].sudo()
        extracted = {}
        print('type of this', type(vals.get('datas')))
        with zipfile.ZipFile(
                BytesIO(base64.b64decode(vals.get('datas'))), "r"
        ) as xlsx:
            # List and filter for XML and REL files
            xml_files = [
                f
                for f in xlsx.namelist()
                if f.endswith(".xml") or f.endswith(".rels")
            ]
            # Extract each file
            for xml_file in xml_files:
                # Read the XML file into memory
                with xlsx.open(xml_file) as file:
                    extracted[xml_file] = file.read().decode("UTF8")
            spreadsheets |= self.sudo().create(
                {
                    "spreadsheet_raw": extracted,
                    "name": vals.get('filename'),
                }
            )
        action = self.env["ir.actions.act_window"]._for_xml_id('spreadsheet_oca.spreadsheet_spreadsheet_act_window')[
            'id']
        return {'id': spreadsheets.id,
                'path': f'/odoo/action-{action}/{spreadsheets.id}/action_spreadsheet_oca?spreadsheet_id={spreadsheets.id}'}
