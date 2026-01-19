from odoo import models, fields


class SaleOrderLine(models.Model):
    _inherit = "sale.order.line"

    def _timesheet_create_task_prepare_values(self, project):
        self.ensure_one()
        response = super()._timesheet_create_task_prepare_values(project)
        response['sale_status'] = 'sold'
        return response

    def _timesheet_create_task(self, project):
        task = super()._timesheet_create_task(project)
        self.env['mail.followers'].create({
                                   'res_id': task.id,
                                   'res_model': 'project.task',
                                   'partner_id': task.partner_id.id,
                                  })
        return task


class AccountMoveLine(models.Model):
    _inherit = 'account.move.line'

    def reconcile(self):
        super().reconcile()
        move_ids = self.move_id.filtered(lambda x: x.move_type == 'out_invoice')
        for move in move_ids:
            for task in self.env['project.task'].search([('sale_line_id', 'in', move.line_ids.sale_line_ids.ids)]):
                task.is_paid = True
                task.sale_status = 'paid'
