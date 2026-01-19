from odoo import http
from odoo.http import request


class MySessionController(http.Controller):

    @http.route('/session/set_partner', type='json', auth='user')
    def set_partner(self, partner_id):
        request.session['partner_id'] = partner_id
        return {'status': 'ok'}
