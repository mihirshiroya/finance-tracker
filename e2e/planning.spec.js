const { test, expect } = require('@playwright/test');
const { randomUUID } = require('node:crypto');
const { signUp } = require('./session');

test('project cash, try a scenario and settle a bill once', async ({ page }) => {
  await signUp(page);
  async function api(path, data, method = 'POST', key = randomUUID()) {
    const prefix = '/api/v1/';
    if (!data) return (await page.request.get(prefix + path)).json();
    const { token } = await (await page.request.get(prefix + 'auth/csrf')).json();
    const res = await page.request.fetch(prefix + path, {
      method, data, headers: { 'X-CSRF-TOKEN': token, 'Idempotency-Key': key },
    });
    expect(res.status(), path).toBe(200);
    return res.json();
  }
  const { id: accountId } = await api('accounts', {alias:'Checking',type:'BANK',opening:'1100'});
  const [{ id: categoryId }, other] = await api('categories');
  const date = offset => new Date(Date.now()+offset*86400000).toISOString().slice(0,10);
  const month = date(0).slice(0,7);
  await api('transactions',{accountId,categoryId,merchant:'Shop',notes:'',tags:[],confirmOverdraft:false,amount:'-100',postedOn:date(0)});
  for (const [name,amount,day] of [['Late','-100',-1],['Rent','-750',1],['Pay','500',2]]) {
    await api('schedules',{name,amount,accountId,categoryId:name==='Rent'?categoryId:other.id,
      anchor:date(day),frequency:'ONCE',tentative:false});
  }
  const rent = (await api('occurrences')).find(item => item.name === 'Rent');
  await api('budgets',{month,categoryId,limit:'900'},'PUT');
  if (date(1).startsWith(month)) {
    await page.goto('/budgets');
    await expect(page.getByText('Remaining 50.00')).toBeVisible();
  }
  await page.goto('/forecast');
  await expect(page.getByText(/Lowest 150.00 .*Closing 650.00/)).toBeVisible();
  await page.getByLabel('Amount',{exact:true}).fill('200');
  await page.getByLabel('Date',{exact:true}).fill(date(1));
  await page.getByRole('button',{name:'Try expense'}).click();
  await expect(page.getByText(/Lowest -50.00 .*Closing 450.00/)).toBeVisible();
  expect((await api('forecast'))[0].lowest).toBe('150.00');
  const key = randomUUID();
  for (let i=0;i<2;i++) {
    await api('occurrences/'+rent.id+'/settle',{version:rent.version,confirmOverdraft:false,amount:'-740',postedOn:date(0)},'POST',key);
  }
  const scenario = await api('forecast/scenario',{accountId,amount:'200',date:date(1)});
  expect(scenario[0]).toMatchObject({posted:'260.00',lowest:'-40.00',closing:'460.00'});
  await page.goto('/budgets');
  await page.getByText('Remaining 60.00').click();
  await expect(page.getByText(/actual 840.00 .*committed 0.00/)).toBeVisible();
});
