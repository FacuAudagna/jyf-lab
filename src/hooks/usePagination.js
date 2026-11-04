import { useState } from 'react';

const usePagination = (items, pageSize) => {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(Math.ceil(items.length / pageSize), 1);
  // Si la lista se achica (filtros, bajas), se vuelve a la última página válida
  const currentPage = Math.min(page, totalPages);
  const pageItems = items.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return {
    page: currentPage,
    setPage,
    totalPages,
    pageItems,
    paginationProps: {
      page: currentPage,
      totalPages,
      shown: pageItems.length,
      total: items.length,
      onChange: setPage
    }
  };
};

export default usePagination;
