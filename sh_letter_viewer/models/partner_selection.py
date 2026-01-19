# -*- coding: utf-8 -*-
import logging
from odoo import models, fields, tools, _

_logger = logging.getLogger(__name__)


class ResCurrency(models.Model):
    _inherit = 'res.currency'

    def get_amount_in_words_in_arabic(self, amount):
        from num2words import num2words
        self.ensure_one()

        def _num2words(number, lang):
            try:
                return num2words(number, lang=lang).title()
            except NotImplementedError:
                return num2words(number, lang='en').title()

        if num2words is None:
            logging.getLogger(__name__).warning("The library 'num2words' is missing, cannot render textual amounts.")
            return ""

        formatted = "%.{0}f".format(self.decimal_places) % amount
        parts = formatted.partition('.')
        integer_value = int(parts[0])
        fractional_value = int(parts[2] or 0)

        lang = self.env['res.lang'].browse(3)  # Arabic language record
        main_part = _num2words(integer_value, lang=lang.iso_code)
        sub_part = _num2words(fractional_value, lang=lang.iso_code)

        # 🧼 Clean Arabic grammar
        main_part = main_part.replace("ألف", "آلاف")
        main_part = main_part.replace("،", " و")
        main_part = main_part.replace("خمسة مئة", "خمسمئة")

        amount_words = tools.ustr(f"{main_part} {self.currency_unit_label}")

        if not self.is_zero(amount - integer_value):
            sub_part = sub_part.replace("،", " و")
            sub_part = sub_part.replace("خمسمائة", "خمسمئة")
            amount_words += f" و {sub_part} {self.currency_subunit_label}"

        return amount_words


class ProjectProject(models.Model):
    _inherit = 'project.project'

    agreement_id = fields.Many2one('agreement', string='Agreement')
    wo_ref_no = fields.Char()


class ResUsers(models.Model):
    _inherit = 'res.users'

    employee_id = fields.Many2one('hr.employee', string='Employee')
