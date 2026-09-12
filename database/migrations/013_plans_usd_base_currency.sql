UPDATE plans
SET monthly_price = ROUND(
      monthly_price / CASE currency
        WHEN 'MXN' THEN 16.968909
        WHEN 'BOB' THEN 12.585617
        WHEN 'ARS' THEN 1509.907400
        WHEN 'CLP' THEN 938.181043
        ELSE 1
      END,
      2
    ),
    annual_price = ROUND(
      annual_price / CASE currency
        WHEN 'MXN' THEN 16.968909
        WHEN 'BOB' THEN 12.585617
        WHEN 'ARS' THEN 1509.907400
        WHEN 'CLP' THEN 938.181043
        ELSE 1
      END,
      2
    ),
    currency = 'USD'
WHERE currency <> 'USD';
