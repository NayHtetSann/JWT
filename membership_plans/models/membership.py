from odoo import models, fields, api, _
from dateutil.relativedelta import relativedelta

_MEMBERSHIP_STATES = [('draft', 'Draft'), ('confirm', 'Confirm'),
                      ('close', 'Close'),('cancel', 'Cancel')]
_MEMBERSHIP_STATUS = [('draft', 'Draft'), ('confirm', 'Confirm'),
                      ('active', 'Active'), ('expire', 'Expired'),
                      ('cancel', 'Cancel')]
PAYMENT_STATE_SELECTION = [
    ('not_paid', 'Not Paid'),
    ('in_payment', 'In Payment'),
    ('paid', 'Paid'),
    ('partial', 'Partially Paid'),
    ('reversed', 'Reversed'),
    ('blocked', 'Blocked'),
    ('invoicing_legacy', 'Invoicing App Legacy'),
]


class MembershipTypes(models.Model):
    _name = 'membership.type'
    _description = 'Membership Type'
    _inherit = ['mail.thread.main.attachment', 'mail.activity.mixin']

    name = fields.Char('Name', required=True)
    code = fields.Char('Short Code')
    product_ids = fields.Many2many('product.template', string='Products')
    description = fields.Text('Description')
    active = fields.Boolean(string='Active', default=True)
    user_id = fields.Many2one('res.users', default=lambda self: self.env.user, string='Responsible')
    note = fields.Text('Description')
    company_id = fields.Many2one('res.company', default=lambda self: self.env.company, string='Company')


class Membership(models.Model):
    _name = 'membership.plan'
    _inherit = ['mail.thread.main.attachment', 'mail.activity.mixin']
    _description = 'Membership Managements'
    _order = "date desc, name desc"

    def action_view_sale(self):
        self.ensure_one()
        sale_order_action = self.env["ir.actions.actions"]._for_xml_id("sale.action_orders")
        sale_order_action.update({
            'domain': [('state', '!=', 'cancel'), ('order_line.product_template_id', '=', self.membership_product_id.id)],
            'context': {'create': 0},
        })
        return sale_order_action

    def action_view_member(self):
        self.ensure_one()
        partner_ids = self.env['sale.order.line'].search([('product_template_id', '=', self.membership_product_id.id)]).mapped('order_partner_id')
        members_action = self.env["ir.actions.actions"]._for_xml_id("account.res_partner_action_customer")
        members_action.update({
            'domain': [('id', 'in', partner_ids.ids)],
            'context': {'create': 0},
        })
        return members_action

    def action_view_product(self):
        self.ensure_one()
        action_window = {
            "type": "ir.actions.act_window",
            "res_model": "product.template",
            "name": _("Product"),
            "views": [[False, "form"]],
            "context": {"create": False, "show_sale": True},
            "res_id": self.membership_product_id.id,
        }

        return action_window

    def _compute_member_count(self):
        for rec in self:
            partner_ids = self.env['sale.order.line'].search(
                [('product_template_id', '=', self.membership_product_id.id)]).mapped('order_partner_id').ids
            rec.member_count = len(set(partner_ids))

    name = fields.Char('Membership')
    date = fields.Date('Requested Date', default=fields.Date.today(), required=True)
    date_from = fields.Date('Date From', readonly=False, compute='_compute_date_range', store=True, copy=False)
    date_to = fields.Date('Date To', readonly=False, compute='_compute_date_range', store=True, copy=False)
    duration = fields.Integer('Month', store=True, copy=False)
    user_id = fields.Many2one('res.users', default=lambda self: self.env.user, string='Responsible')
    description = fields.Html('Description')
    note = fields.Text('Description')
    company_id = fields.Many2one('res.company', default=lambda self: self.env.company, string='Company')
    state = fields.Selection(_MEMBERSHIP_STATES, string='State', default='draft')
    membership_status = fields.Selection(_MEMBERSHIP_STATUS, string='State', default='draft', copy=False)
    payment_status = fields.Selection([('no_paid', 'No Paid'), ('paid', 'Paid')], string='Payment status',
                                      default='no_paid')
    membership_id = fields.Many2one('membership.type', string='Membership', required=True)
    currency_id = fields.Many2one('res.currency', default=lambda self: self.env.company.currency_id)
    line_ids = fields.One2many('membership.line', 'plan_id', string='Lines', copy=True)
    sale_order_id = fields.Many2one('sale.order', 'Sale Order')
    order_count = fields.Integer(compute='_compute_sale_order_count')
    member_count = fields.Integer(compute='_compute_member_count')
    membership_product_id = fields.Many2one('product.template', 'Membership Product')
    sale_price_subtotal = fields.Float(compute='_compute_sale_amount')

    @api.depends('line_ids.product_id')
    def compute_event_product(self):
        for rec in self:
            rec.product_id = False
            if any(line.product_id.service_tracking == 'event' for line in rec.line_ids):
                rec.product_id = rec.line_ids.filtered(lambda x: x.product_id.service_tracking == 'event')[
                    0].product_id.id

    @api.depends('line_ids.product_id')
    def _check_event_product(self):
        for rec in self:
            rec.is_event = False
            if any(line.product_id.service_tracking == 'event' for line in rec.line_ids):
                rec.is_event = True

    def _get_date_range(self, duration):
        date_from = fields.Date.today()
        date_to = date_from + relativedelta(months=duration)
        return date_from, date_to

    @api.depends('duration')
    def _compute_date_range(self):
        for rec in self:
            date_from, date_to = rec._get_date_range(rec.duration)
            rec.date_from = date_from
            rec.date_to = date_to

    @api.depends('product_id')
    def _compute_price_unit(self):
        for rec in self:
            rec.price_unit = rec.product_id.list_price

    @api.depends('event_id')
    def _compute_event_ticket_id(self):
        """ Pre-select the ticket of the event selected if it is the only one """
        for configurator in self:
            event_ticket_ids = self.env['event.event.ticket'].search([
                ('event_id', '=', configurator.event_id.id),
                ('product_id', '=', configurator.product_id.id)], limit=2)
            configurator.event_ticket_id = event_ticket_ids if len(event_ticket_ids) == 1 else False

    @api.depends('state', 'payment_status')
    def _compute_membership_state(self):
        for rec in self:
            rec.membership_status = rec.payment_status == 'paid' and 'active' or rec.state
            if fields.Date.today() > rec.date_to:
                rec.membership_status = 'expire'

    # actions sale orders
    def _compute_sale_order_count(self):
        for rec in self:
            rec.order_count = self.env['sale.order.line'].search_count(
                [('product_template_id', '=', rec.membership_product_id.id)]) or 0

    def _compute_sale_amount(self):
        for rec in self:
            order_line = self.env['sale.order.line'].search(
                [('product_template_id', '=', rec.membership_product_id.id)])
            rec.sale_price_subtotal = sum(order_line.mapped('order_id.amount_total'))

    def _prepare_order_line(self):
        orderline = [(0, 0, {'product_id': line.product_id.id,
                             'product_uom_qty': line.quantity,
                             'price_unit': line.price_unit,
                             'event_id': line.event_id and line.event_id.id or False,
                             'event_ticket_id': line.event_ticket_id and line.event_ticket_id.id or False, }) for line
                     in self.line_ids]
        return orderline

    def _prepare_order_val(self):
        self.ensure_one()
        orderline = self._prepare_order_line()
        vals = {'origin': self.name,
                'partner_invoice_id': self.partner_id.id,
                'partner_shipping_id': self.partner_id.id,
                'order_line': orderline,
                }
        return vals

    def action_create_sale(self):
        vals = self._prepare_order_val()
        return self.env['sale.order'].create(vals)

    def _prepare_product_vals(self):
        return {'name': self.name,
                'type': 'service',
                'membership_date_from': self.date_from,
                'membership_date_to': self.date_to,
                'list_price': sum(self.line_ids.mapped('price_subtotal')),
                'description': self.description,
                'membership': True, }

    def action_create_product(self):
        if not self.membership_product_id:
            vals = self._prepare_product_vals()
            product_id = self.env['product.template'].create(vals)
            return product_id
        return self.membership_product_id

    def action_confirm(self):
        self.ensure_one()
        product_id = self.action_create_product()
        return self.write({'state': 'confirm', 'membership_product_id': product_id.id})

    def action_activate(self):
        self.ensure_one()
        self.membership_status = 'active'
        self.membership_product_id.is_published = True

    def action_close_sale(self):
        self.ensure_one()
        self.state = 'close'
        self.membership_product_id.is_published = False

    #event registration
    def action_registration_event(self, so_line):
        vals = {}
        # vals['sale_order_id'] = so_line.order_id.id
        membership_event_lines = self.line_ids.filtered('event_ticket_id')
        for line in membership_event_lines:
            # Add new registrations
            vals['event_registration_ids'] = [[0, 0, {
                'event_id': line.event_id.id,
                'event_ticket_id': line.event_ticket_id.id,
                'name': so_line.order_partner_id.name,
                'email': so_line.order_partner_id.email,
                'phone': so_line.order_partner_id.phone,
                'sale_order_line_id': so_line.id,
            }] for _count in range(int(line.quantity))]
            event_reg_id = self.env['registration.editor'].create(vals)
            event_reg_id.action_make_registration()
        return True


class AccountMoveLine(models.Model):
    _inherit = 'account.move.line'

    def reconcile(self):
        super().reconcile()
        move_ids = self.move_id.filtered(lambda x: x.move_type == 'out_invoice')
        for move in move_ids:
            if move.payment_state == 'paid':
                order_id = move.line_ids.sale_line_ids.order_id
                membership = self.env['membership.plan'].search([('sale_order_id', '=', order_id.id)])
                if membership:
                    membership.payment_status = 'paid'


class ProductTemplate(models.Model):
    _inherit = 'product.template'

    duration = fields.Integer()
