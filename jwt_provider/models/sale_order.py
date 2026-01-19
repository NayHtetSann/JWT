from odoo import models


class SaleOrder(models.Model):
    _inherit = 'sale.order'

    def preview_spreadsheet(self):
        self.ensure_one()
        super().preview_spreadsheet()
        redirect = '/web'
        return {
            'type': 'ir.actions.act_url',
            'target': 'new',
            'url': f'/auth/signin?redirect={redirect}&order_id={self.id}&token={self.env.user._get_last_token()}',
        }


class SaleOrderRevision(models.Model):
    _inherit = 'sale.order.revision'

    def open_spreadsheet(self):
        return {
            'type': 'ir.actions.act_url',
            'target': 'new',
            'url': f'/open/spreadsheet?view_type=current&spreadsheet_id={self.spreadsheet_id}&token={self.env.user._get_last_token()}',
        }

    def modify_spreadsheet(self):
        return {
            'type': 'ir.actions.act_url',
            'target': 'new',
            'url': f'/open/spreadsheet?view_type=modify&spreadsheet_id={self.spreadsheet_id}&token={self.env.user._get_last_token()}',
        }
