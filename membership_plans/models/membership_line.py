from odoo import models, fields, api, _
import json


class MembershipLine(models.Model):
    _name = 'membership.line'
    _description = 'Membership Lines'

    @api.depends('membership_id')
    def _compute_product_domain(self):
        for line in self:
            line.product_domain = json.dumps(
                [('id', 'in', line.membership_id.product_ids.ids)]
            )

    @api.depends('product_id')
    def _compute_event_id(self):
        event_lines = self.filtered(lambda line: line.product_id and line.product_id.service_tracking == 'event')
        (self - event_lines).event_id = False
        for line in event_lines:
            if line.product_id not in line.event_id.event_ticket_ids.product_id:
                line.event_id = False

    @api.depends('event_id')
    def _compute_event_ticket_id(self):
        event_lines = self.filtered('event_id')
        (self - event_lines).event_ticket_id = False
        for line in event_lines:
            if line.event_id != line.event_ticket_id.event_id:
                line.event_ticket_id = False

    product_id = fields.Many2one('product.product', 'Product', required=True)
    product_template_id = fields.Many2one('product.template', 'Product', required=True)
    name = fields.Char('Description', compute='_compute_name', store=True, readonly=False, required=True,
                       precompute=True)
    quantity = fields.Float('Quantity', default=1)
    price_unit = fields.Monetary('Price Unit', currency_field='currency_id', compute='_compute_price_unit',
                                 digits='Product Price', store=True, readonly=False, required=True, precompute=True)
    price_subtotal = fields.Monetary('Amount', currency_field='currency_id', compute='_compute_amount', store=True,
                                     precompute=True)
    currency_id = fields.Many2one('res.currency', default=lambda self: self.env.company.currency_id)
    plan_id = fields.Many2one('membership.plan', string='Membership Plan')
    membership_id = fields.Many2one('membership.type', string='Membership')
    product_domain = fields.Char(compute='_compute_product_domain', store=True, readonly=True)
    event_id = fields.Many2one(
        'event.event', string='Event',
        compute="_compute_event_id", store=True, readonly=False, precompute=True,
        help="Choose an event and it will automatically create a registration for this event.")
    event_ticket_id = fields.Many2one(
        'event.event.ticket', string='Ticket Type',
        compute="_compute_event_ticket_id", store=True, readonly=False, precompute=True,
        help="Choose an event ticket and it will automatically create a registration for this event ticket.")
    service_tracking = fields.Selection(related='product_id.service_tracking', depends=['product_id'])

    @api.depends('product_id')
    def _compute_name(self):
        for line in self:
            line.name = line.product_id.get_product_multiline_description_sale()

    @api.depends('product_id', 'quantity')
    def _compute_price_unit(self):
        for line in self:
            line.price_unit = line.product_id._get_tax_included_unit_price_from_price(
                line.product_id.list_price,
                product_taxes=line.product_id.taxes_id.filtered(
                    lambda tax: tax.company_id == line.env.company
                ),
            )

    @api.depends('product_id', 'price_unit', 'quantity')
    def _compute_amount(self):
        for line in self:
            line.price_subtotal = line.price_unit * line.quantity

    def _init_registrations(self, so_line):
        """ Create registrations linked to a membership line. A membership
        line has a product quantity attribute that will be the number of
        registrations linked to this line. """
        registrations_vals = []
        for line in self:
            if line.service_tracking != 'event':
                continue
            for _count in range(int(line.quantity) - len(so_line.registration_ids)):
                values = {
                    'name': so_line.order_partner_id.name,
                    'email': so_line.order_partner_id.email,
                    'phone': so_line.order_partner_id.phone,
                    'sale_order_id': so_line.order_id.id,
                    'event_id': line.event_id.id,
                    'event_ticket_id': line.event_ticket_id.id,
                    'membership_line': line.id,
                }
                registrations_vals.append(values)

        if registrations_vals:
            self.env['event.registration'].sudo().create(registrations_vals)
        return True

    def _convert_qty_company_hours(self, dest_company):
        return self.product_uom_qty

    def _timesheet_create_task_prepare_values(self, sol_line, project):
        self.ensure_one()
        allocated_hours = 0.0
        if self.product_id.service_type not in ['milestones', 'manual']:
            allocated_hours = sol_line._convert_qty_company_hours(sol_line.company_id)
        sale_line_name_parts = sol_line.name.split('\n')
        title = self.product_id.name
        description = '<br/>'.join(sale_line_name_parts[1:])
        return {
            'name': title if project.sale_line_id else '%s - %s' % (sol_line.order_id.name or '', title),
            'allocated_hours': allocated_hours,
            'partner_id': sol_line.order_id.partner_id.id,
            'description': description,
            'project_id': project.id,
            'sale_line_id': sol_line.id,
            'sale_order_id': sol_line.order_id.id,
            'company_id': project.company_id.id,
            'sale_status': 'sold',
            'user_ids': False,  # force non assigned task, as created as sudo()
        }

    def _timesheet_create_task(self, so_line):
        for line in self:
            values = line._timesheet_create_task_prepare_values(so_line, line.product_template_id.project_id)
            task = self.env['project.task'].sudo().create(values)
            so_line.task_id = task
            # post message on task
            task_msg = _("This task has been created from: %(order_link)s (%(product_name)s)",
                         order_link=so_line.order_id._get_html_link(),
                         product_name=line.product_id.name,
                         )
            task.message_post(body=task_msg)
        return True


class EventRegistration(models.Model):
    _inherit = 'event.registration'

    membership_line = fields.Many2one('membership.line', 'Membership Line')


class ProjectTask(models.Model):
    _inherit = 'project.task'

    is_paid = fields.Boolean(default=False)
    sale_status = fields.Selection(string="Payment Status", selection=[
        ('sold', 'No Paid'),
        ('paid', 'Paid'),
        ('free', 'Free'),
    ], default='free')
