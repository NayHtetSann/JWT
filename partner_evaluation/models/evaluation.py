from odoo import models, fields


class PartnerEvaluation(models.Model):
    _name = 'res.partner.evaluation'
    _description = 'Evaluation'

    partner_id = fields.Many2one('res.partner', string='Partner', required=True)
    name = fields.Char('Name', related='question_id.name')
    question_id = fields.Many2one('evaluation.question', 'Question', required=True)
    check = fields.Selection([('yes', 'Yes'), ('no', 'No')], string='Choose', required=False)


class EvaluationQuestion(models.Model):
    _name = 'evaluation.question'
    _description = 'Evaluation Question'
    _order = 'sequence asc'

    name = fields.Char('Question', required=True)
    point = fields.Integer('Points')
    sequence = fields.Integer('Sequence')


class ResPartner(models.Model):
    _inherit = 'res.partner'

    evaluation_line_ids = fields.One2many('res.partner.evaluation', 'partner_id', string='Evaluation')

    def generate_question(self):
        self.ensure_one()
        lines = [[0, 0, {'partner_id': self.id,
                         'question_id': que.id}] for que in self.env['evaluation.question'].search([])]

        self.evaluation_line_ids = lines
