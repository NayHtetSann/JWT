from odoo import fields, models, api

class ResConfigSettings(models.TransientModel):

    _inherit = 'res.config.settings'
    expires_in = fields.Char(
        string='Token Lifetime', default=30.0, 
        help='Token expiration date in DAY.',config_parameter='access_token_expires_in'
    )

    # KEY
    jwt_secret_key = fields.Char("JWT Key", config_parameter='jwt_secret_key')

    # Algorithm
    jwt_algorithm = fields.Char("Algorithm", config_parameter='jwt_algorithm')

    @api.model
    def get_values(self):
        res = super(ResConfigSettings,self).get_values()
        ICPSudo = self.env['ir.config_parameter'].sudo()
        expires_in = ICPSudo.get_param('access_token_expires_in')
        res.update(expires_in=expires_in)
        return res