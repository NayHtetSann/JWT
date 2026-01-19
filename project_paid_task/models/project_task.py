from odoo import models, fields, api


class ProjectTask(models.Model):
    _inherit = 'project.task'

    is_paid = fields.Boolean(default=False)
    sale_status = fields.Selection(string="Payment Status", selection=[
        ('sold', 'No Paid'),
        ('paid', 'Paid'),
        ('free', 'Free'),
    ], default='free')

