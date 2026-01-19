from odoo import models, fields, api, _
from odoo.exceptions import UserError, ValidationError
import logging

_logger = logging.getLogger(__name__)


class ProjectProject(models.Model):
    _inherit = 'project.project'

    letter_ids = fields.One2many('sh.letter', 'project_id', string='Letters')


class Agreement(models.Model):
    _inherit = 'agreement'

    operating_unit_id = fields.Many2one('operating.unit', domain="[('code','in',['RCC','HCI','MTI','CCT'])]")


class ShLetter(models.Model):
    _inherit = "sh.letter"

    def view_letter_form(self):
        self.ensure_one()
        return {
            'name': "Letter",
            'type': 'ir.actions.client',
            'tag': 'sh.letter.Viewer',
            'context': {
                'active_id': self.id,
                'id': self.id,
                'fallback_action': 'sh_certificate.sh_letter_menu_action',
                'partner_id': self.sh_partner_id.id,
            },
        }

    def px_to_mm(self, px, dpi=96):  # 96 DPI is common for screens
        return round(px * 25.4 / dpi, 2)

    def _raw_html_blocks(self):
        self.ensure_one()
        if self.lang == 'eng':
            firstDiv = f'<div style="min-height:{170 - self.px_to_mm(self.footerHeight + 45)}mm !important;" class="main-div main-height'
            raw_html = self.raw_html.replace('<div class="main-div main-height', firstDiv)
            otherDiv = f'</div><div class="main-div text-left bg-edit" style="page-break-before: always;min-height: {255 - self.px_to_mm(self.footerHeight+45)}mm !important;"'
            return raw_html.replace('</div><div class="main-div text-left bg-edit"', otherDiv)
        firstDiv = f'<div style="min-height:{180 - self.px_to_mm(self.footerHeight + 45)}mm !important;" class="main-div main-height'
        raw_html = self.raw_html.replace('<div class="main-div main-height', firstDiv)
        otherDiv = f'</div><div class="main-div text-right bg-edit" style="page-break-before: always;min-height: {255 - self.px_to_mm(self.footerHeight+45)}mm !important;"'
        return raw_html.replace('</div><div class="main-div text-right bg-edit"', otherDiv)

    def _default_content(self):
        return """<div class="main-div main-height">
                    <p><br></p>
                  </div>"""

    raw_html = fields.Html(default=_default_content)
    is_edited = fields.Boolean(default=False)
    image_1920 = fields.Image(related='sh_partner_id.image_1920')
    state = fields.Selection([
        ("draft", "Draft"),
        ("sent", "Sent"),
        ("approve", "Approved"),
        ("cancel", "Rejected")], string="Status",
        readonly=True, index=True, copy=False, default="draft", tracking=True)
    allow_to_approve = fields.Boolean(default=False, compute='_check_approval_access')
    is_manager = fields.Boolean(default=False, compute='_check_is_manager')
    is_general = fields.Boolean()
    footerHeight = fields.Integer()

    # new sequence format
    def get_coded_seq(self, sequence_code):
        code = sequence_code[0]
        client_code = self.sh_partner_id.x_short_code or ''
        number = sequence_code[3]
        year = sequence_code[2]
        if self.operating_unit_id.code == 'RCC':
            city_code = self.employee_id.city_id.x_city_code or ''
            updated_seq = code + "/"
            if client_code:
                updated_seq = updated_seq + client_code + "/"
            updated_seq = updated_seq + year[-2:] + "/L" + city_code + "/" + number
        else:
            code = sequence_code[0]
            city_code = self.employee_id.city_id.x_city_code_2
            prefix = sequence_code[1]
            updated_seq = code + "-" + city_code + "-" + year + "-" + prefix + "" + number
        return updated_seq

    def _check_approval_access(self):
        for rec in self:
            rec.allow_to_approve = False
            if rec.employee_id and rec.employee_id == self.env.user.employee_id and rec.state == 'sent':
                rec.allow_to_approve = True

    def _check_is_manager(self):
        for rec in self:
            rec.is_manager = False
            if rec.employee_id and rec.employee_id == self.env.user.employee_id:
                rec.is_manager = True

    def _compute_formatted_status(self):
        """ Compute formatted status with emoji and color """
        state_mapping = {
            'draft': ("🟡 Draft", "#ffc107", "#000"),
            'sent': ("🔵 Waiting manager's approval", "#007bff", "#fff"),
            'approve': ("🟢 Approved", "#28a745", "#fff"),
            'cancel': ("🔴 Rejected", "#dc3545", "#fff"),
        }
        for record in self:
            status_text, bg_color, text_color = state_mapping.get(record.state, ("❓ Unknown", "#6c757d", "#fff"))
            record.formatted_status = status_text

    def select_format_js(self, lang):
        if self.lang != lang:
            if lang == 'arabic':
                self.x_letter_conf_id = 1
            else:
                self.x_letter_conf_id = 9
        return self.x_letter_conf_id.html_body

    def select_format_1_js(self, lang):
        if self.lang != lang:
            if lang == 'arabic':
                self.x_letter_conf_id_1 = 3
            else:
                self.x_letter_conf_id_1 = 9
        return self.x_letter_conf_id_1.html_body

    def select_format_2_js(self, lang):
        if self.lang != lang:
            if lang == 'arabic':
                self.x_letter_conf_id_2 = 4
            else:
                self.x_letter_conf_id_2 = 9
        return self.x_letter_conf_id_2.html_body

    @api.model
    def create(self, vals):
        vals = {'sh_layout_selection': "letter",
                'lang': 'arabic',
                'operating_unit_id': False,
                'summary': "",
                'x_active': True,
                'x_letter_conf_id': 1,
                'x_letter_conf_id_1': 3,
                'x_letter_conf_id_2': 4,
                'x_letter_conf_id_3': False,
                'date': fields.Date.today(),
                'is_general': vals.get('is_general'),
                }
        letter_id = super(ShLetter, self).create(vals)
        if letter_id.lang == 'eng':
            a_ae = ['BOQ', 'Photos']
            cc_e = ['Archives']
            attachment_ids = self.env['attachment.type'].search([('name', 'in', a_ae)])
            for x in attachment_ids:
                letter_id.attachment_ids = [(4, x.id)]
            cc_ids = self.env['send.cc'].search([('name', 'in', cc_e)])
            for ce in cc_ids:
                letter_id.send_cc_ids = [(4, ce.id)]
        else:
            a_ar = ['تقارير', 'جدول الكميات']
            cc_ar = ['الأرشيف']
            attachment_ids = self.env['attachment.type'].search([('name', 'in', a_ar)])
            for x in attachment_ids:
                letter_id.attachment_ids = [(4, x.id)]
            cc_ids = self.env['send.cc'].search([('name', 'in', cc_ar)])
            for c in cc_ids:
                letter_id.send_cc_ids = [(4, c.id)]
        return letter_id

    # remove sh partner exit or not validation error according to farah request
    def button_approve(self):
        if not self.employee_id.city_id:
            raise ValidationError("City code not found !")
        if self.env.user.employee_id != self.employee_id:
            raise UserError("You are not allowed to perform this operation")

        if self.sh_layout_selection == 'quotation' and self.lang == 'eng':
            # self.letter_content_html = self.generate_html_eng()
            self.update(
                {"sh_sequence": self.get_quo_sequence()})
        if self.sh_layout_selection == 'quotation' and self.lang == 'arabic':
            # self.letter_content_html = self.generate_html_arabic()
            self.update(
                {"sh_sequence": self.get_quo_sequence()})
        if self.sh_layout_selection == 'invoice' and self.lang == 'eng':
            # self.letter_content_html = self.generate_html_eng_inv()
            self.update(
                {"sh_sequence": self.get_inv_sequence()})
        if self.sh_layout_selection == 'invoice' and self.lang == 'arabic':
            # self.letter_content_html = self.generate_html_arabic_inv()
            self.update(
                {"sh_sequence": self.get_inv_sequence()})
        if self.sh_layout_selection == 'letter' and self.lang == 'eng':
            # self.letter_content_html = self.generate_html_english_letter()
            self.update(
                {"sh_sequence": self.get_ltr_sequence()})
        if self.sh_layout_selection == 'letter' and self.lang == 'arabic':
            # self.letter_content_html = self.generate_html_arabic_letter()
            self.update(
                {"sh_sequence": self.get_ltr_sequence()})
        self.state = 'approve'
        if self.x_rejected_count != 0:
            self.sh_sequence = self.sh_sequence + "- R" + str(self.x_rejected_count)


class LetterRequest(models.TransientModel):
    _inherit = 'letter.request'
    _description = 'Letter Request'

    def _get_values(self):
        return self.env['sh.partner'].search([('customer_type', '=', 'customer')])

    partner_ids = fields.Many2many('sh.partner', string="Select Partners", default=lambda self: self._get_values())
    operating_unit_id = fields.Many2one('operating.unit', domain="[('code','in',['RCC','HCI','MTI','CCT'])]",
                                        required=False)

    # def create_letter(self):
    #     partner_id = request.session.get('partner_id', False)
    #     if not partner_id:
    #         raise UserError(_('Please select customer first!'))
    #     vals = {'sh_layout_selection': "letter",
    #             'lang': 'arabic',
    #             'operating_unit_id': False,
    #             'summary': "",
    #             'sh_partner_id': int(partner_id),
    #             'x_active': True,
    #             'x_letter_conf_id': 1,
    #             'x_letter_conf_id_1': 3,
    #             'x_letter_conf_id_2': 4,
    #             'x_letter_conf_id_3': False,
    #             'date': fields.Date.today()
    #             }
    #     letter_id = self.env['sh.letter'].create(vals)
    #     if letter_id.lang == 'eng':
    #         a_ae = ['BOQ', 'Photos']
    #         cc_e = ['Archives']
    #         attachment_ids = self.env['attachment.type'].search([('name', 'in', a_ae)])
    #         for x in attachment_ids:
    #             letter_id.attachment_ids = [(4, x.id)]
    #         cc_ids = self.env['send.cc'].search([('name', 'in', cc_e)])
    #         for ce in cc_ids:
    #             letter_id.send_cc_ids = [(4, ce.id)]
    #     else:
    #         a_ar = ['تقارير', 'جدول الكميات']
    #         cc_ar = ['الأرشيف']
    #         attachment_ids = self.env['attachment.type'].search([('name', 'in', a_ar)])
    #         for x in attachment_ids:
    #             letter_id.attachment_ids = [(4, x.id)]
    #         cc_ids = self.env['send.cc'].search([('name', 'in', cc_ar)])
    #         for c in cc_ids:
    #             letter_id.send_cc_ids = [(4, c.id)]
    #     request.session.pop('partner_id')
    #     return letter_id.view_letter_form()
