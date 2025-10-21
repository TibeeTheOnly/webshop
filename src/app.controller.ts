import { Body, Controller, Get, HttpStatus, Post, Render, Res } from '@nestjs/common';
import { AppService } from './app.service';
import type { Response } from 'express';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  // Render a simple HTML form
  @Get()
  @Render('index')
  showForm() {
    return { title: 'Rendelés leadása', errors: {}, values: {} };
  }

  // Handle form submission and save to CSV, then render success page
  @Post('order')
  async submitOrder(@Body() body: any, @Res() res: Response) {
    // Normalize quantity to number if possible
    const order = {
      name: body.name?.toString() ?? '',
      country: body.country?.toString() ?? '',
      city: body.city?.toString() ?? '',
      zip: body.zip?.toString() ?? '',
      email: body.email?.toString() ?? '',
      product: body.product?.toString() ?? '',
      quantity: typeof body.quantity === 'string' ? Number(body.quantity) || body.quantity : body.quantity,
    };

    const errors = this.appService.validateOrder(order);
    if (Object.keys(errors).length > 0) {
      return res
        .status(HttpStatus.BAD_REQUEST)
        .render('index', { title: 'Rendelés leadása', errors, values: order });
    }

    await this.appService.saveOrder(order);
    return res.render('order-success', { title: 'Sikeres rendelés', order });
  }
}
