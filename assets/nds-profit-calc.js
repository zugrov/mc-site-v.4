(function () {
  var ids = [
    "sales", "purchases", "inputRate", "deductible", "other",
    "special", "usnRate", "reduction", "standard", "profitRate"
  ];
  var defaults = [
    100000000, 50000000, 22, 100, 20000000, 5, 6, 0, 22, 25
  ];

  function fmt(value) {
    return new Intl.NumberFormat("ru-RU", {
      maximumFractionDigits: 0
    }).format(value) + " ₽";
  }

  function pct(value) {
    return new Intl.NumberFormat("ru-RU", {
      maximumFractionDigits: 2
    }).format(value) + "%";
  }

  function mount(root) {
    var results = [];
    var exportRows = [];

    function $(id) {
      return root.querySelector("#" + id);
    }

    function calc() {
      var v = {};
      ids.forEach(function (id) {
        v[id] = Number($(id).value);
      });
      var invalid = ids.some(function (id) {
        return $(id).value === "" || !Number.isFinite(v[id]) || v[id] < 0;
      }) || ["deductible", "usnRate", "profitRate"].some(function (id) {
        return v[id] > 100;
      });
      $("error").hidden = !invalid;
      $("csv").disabled = invalid;
      if (invalid) {
        $("error").textContent = "Проверьте ввод: суммы должны быть неотрицательными, "
          + "ставки и доля вычета — от 0 до 100%.";
        return;
      }
      var credit = v.purchases * v.inputRate / (100 + v.inputRate) * v.deductible / 100;
      results = [0, 1, 2].map(function (i) {
        var rate = i === 0 ? v.special : v.standard;
        var out = v.sales * rate / (100 + rate);
        var net = v.sales - out;
        var inp = i === 0 ? 0 : credit;
        var cost = v.purchases - inp;
        var pre = net - cost - v.other;
        var raw = net * v.usnRate / 100;
        var red = i === 1 ? 0 : Math.min(v.reduction, raw * 0.5);
        var tax = i === 1
          ? Math.max(0, pre) * v.profitRate / 100
          : Math.max(0, raw - red);
        var profit = pre - tax;
        return {
          label: i === 0
            ? "УСН + НДС " + rate + "%"
            : (i === 1 ? "ОСНО" : "УСН + НДС " + rate + "% с вычетами"),
          out: out,
          net: net,
          inp: inp,
          cost: cost,
          pre: pre,
          tax: tax,
          red: red,
          profit: profit,
          vat: out - inp,
          total: out - inp + tax
        };
      });
      $("head0").textContent = results[0].label;
      $("head2").textContent = results[2].label;
      $("cards").innerHTML = results.map(function (item) {
        var margin = item.net > 0
          ? pct(item.profit / item.net * 100)
          : "не определяется";
        return '<div class="card"><h3>' + item.label + '</h3>'
          + '<div class="amount accent">' + fmt(item.profit) + "</div>"
          + "<p>Годовая расчётная прибыль</p><small>В месяц: "
          + fmt(item.profit / 12) + "<br>Рентабельность к доходу без НДС: "
          + margin + "</small></div>";
      }).join("");
      var diff = results[0].profit - results[1].profit;
      var change = diff >= 0 ? "снижение" : "увеличение";
      var share = results[0].profit > 0
        ? ", или " + pct(Math.abs(diff) / results[0].profit * 100)
        : "; процент изменения не показан: базовая прибыль неположительная";
      $("summary").textContent = "ОСНО относительно УСН + НДС " + v.special + "%: "
        + change + " прибыли на " + fmt(Math.abs(diff)) + " в год ("
        + fmt(Math.abs(diff) / 12) + " в месяц)" + share
        + ". Это результат заданных допущений, не универсальная оценка.";
      var rows = [
        ["Продажи с НДС"].concat(results.map(function () { return v.sales; })),
        ["НДС с продаж"].concat(results.map(function (item) { return item.out; })),
        ["Доход без НДС"].concat(results.map(function (item) { return item.net; })),
        ["Доступный входной НДС"].concat(results.map(function (item) { return item.inp; })),
        ["Закупки в расходах"].concat(results.map(function (item) { return item.cost; })),
        ["Прочие расходы"].concat(results.map(function () { return v.other; })),
        ["НДС: к уплате (+) / превышение вычетов (−)"].concat(
          results.map(function (item) { return item.vat; })
        ),
        ["Результат до УСН / налога на прибыль"].concat(
          results.map(function (item) { return item.pre; })
        ),
        ["Уменьшение УСН на взносы"].concat(results.map(function (item) { return item.red; })),
        ["УСН / налог на прибыль"].concat(results.map(function (item) { return item.tax; })),
        ["НДС (сальдо) + УСН / налог на прибыль"].concat(
          results.map(function (item) { return item.total; })
        ),
        ["Расчётная прибыль после налогов"].concat(
          results.map(function (item) { return item.profit; })
        )
      ];
      exportRows = rows;
      $("rows").innerHTML = rows.map(function (row) {
        var cells = row.slice(1).map(function (n) {
          return "<td>" + fmt(n) + "</td>";
        }).join("");
        return "<tr><td>" + row[0] + "</td>" + cells + "</tr>";
      }).join("");
      var target = results[0].profit;
      var taxRate = v.profitRate / 100;
      if (taxRate >= 1 && target > 0) {
        $("price").textContent = "При ставке налога на прибыль 100% "
          + "положительную целевую прибыль получить нельзя.";
        return;
      }
      var neededPre = target > 0 ? target / (1 - taxRate) : target;
      var neededNet = v.purchases - credit + v.other + neededPre;
      var neededGross = neededNet * (1 + v.standard / 100);
      if (neededGross < 0) {
        $("price").textContent = "При этих параметрах расчётная целевая выручка "
          + "отрицательна; сценарий сохранения прибыли неприменим.";
        return;
      }
      var priceChange = v.sales > 0
        ? " — изменение конечной цены на " + pct((neededGross / v.sales - 1) * 100)
        : "";
      $("price").textContent = "Для сохранения " + fmt(target)
        + " прибыли годовые продажи с НДС должны составить "
        + fmt(neededGross) + priceChange + ".";
    }

    ids.forEach(function (id) {
      $(id).addEventListener("input", calc);
    });
    $("reset").addEventListener("click", function () {
      ids.forEach(function (id, index) {
        $(id).value = defaults[index];
      });
      calc();
    });
    $("csv").addEventListener("click", function () {
      if (!$("error").hidden) return;
      var rows = [
        ["maxima consulting — годовая модель"],
        ["Параметр", "Значение"]
      ].concat(ids.map(function (id) {
        return [id, $(id).value];
      })).concat([[]]).concat([
        ["Показатель"].concat(results.map(function (item) { return item.label; }))
      ]).concat(exportRows);
      var text = "\uFEFF" + rows.map(function (row) {
        return row.map(function (cell) {
          return '"' + String(cell).replaceAll('"', '""') + '"';
        }).join(";");
      }).join("\r\n");
      var url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
      var link = document.createElement("a");
      link.href = url;
      link.download = "raschet-nds.csv";
      link.click();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
    calc();
  }

  document.querySelectorAll("[data-nds-calc]").forEach(mount);
})();
