import { Body, Controller, Get, HttpStatus, Post, Render, Res } from '@nestjs/common';
import { AppService } from './app.service';
import type { Response } from 'express';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @Render('index')
  showForm() {
    return { title: 'Rendelés leadása', errors: {}, values: {} };
  }
  @Post('order')
  async submitOrder(@Body() body: any, @Res() res: Response) {
    const { order, errors } = this.appService.parseAndValidate(body);

    if (Object.keys(errors).length > 0) {
      const safeValues = { ...order, payment: '', cardCvv: '', cardName: '' };
      return res.status(HttpStatus.BAD_REQUEST).render('index', {
        title: 'Rendelés leadása',
        errors,
        values: safeValues,
      });
    }

    await this.appService.saveOrder(order);

    const digits = order.payment?.replace(/[^0-9]/g, '') ?? '';
    const displayOrder = {
      ...order,
      cardLast4: digits.slice(-4),
      payment: undefined,
      cardCvv: undefined,
    };
    return res.render('order-success', { title: 'Sikeres rendelés', order: displayOrder });
  }
}
