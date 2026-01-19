from odoo import models, fields


class SaleOrder(models.Model):
    _inherit = 'sale.order'

    def action_confirm(self):
        res = super(SaleOrder, self).action_confirm()
        # membership event registration
        for so in self:
            if not any(line.product_template_id.membership for line in so.order_line):
                continue
            so_line = so.order_line.filtered(lambda x: x.product_template_id.membership is True)
            membership = self.env['membership.plan'].search([('membership_product_id', '=', so_line.product_template_id.id)])
            membership_line = membership.line_ids.filtered('event_ticket_id')
            membership_line._init_registrations(so_line)

            # membership timesheet task
            if not any(line.product_template_id.project_id for line in membership.line_ids):
                continue
            membership_line = membership.line_ids.filtered(lambda x: x.service_tracking in ['task_global_project'])
            membership_line._timesheet_create_task(so_line)

        return res

