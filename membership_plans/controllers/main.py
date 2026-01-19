from odoo import http
from odoo.http import request


class WebsiteMembershipController(http.Controller):

    @http.route('/membership', type='http', auth="public", website=True)
    def membership(self):
        return request.render("membership_plans.index", {})
